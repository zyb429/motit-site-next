/**
 * Офлайн-рендер 3D-объекта hero в видео.
 *
 * Запуск:  bun run render:hero
 * Опции:   SIZE=720 FPS=24 CRF=34 KEEP_FRAMES=1 CHROME_PATH=... FFMPEG_PATH=...
 *
 * Как это работает:
 *  1. сцена (scripts/hero-object/scene.ts) собирается Bun-ом в браузерный бандл;
 *  2. бандл отдаётся локальным http-сервером и открывается в headless Chrome
 *     (WebGL через SwiftShader — GPU машины не нужен);
 *  3. скрипт по одному кадру просит canvas отдать PNG с прозрачным фоном;
 *  4. ffmpeg собирает из кадров зацикленный VP9/WebM с альфа-каналом
 *     и статичный постер WebP.
 *
 * Результат кладётся в public/, поэтому на проде рендеринг уже не выполняется:
 * сервер отдаёт готовый файл, а клиент только декодирует видео.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import {
    copyFile,
    mkdir,
    mkdtemp,
    readdir,
    readFile,
    rm,
    stat,
    writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";

// Bun API, которых нет в @types/node — объявляем минимум, который используем.
declare const Bun: {
    build(options: {
        entrypoints: string[];
        outdir: string;
        target: "browser";
        format: "esm";
        minify?: boolean;
        sourcemap?: "none" | "linked" | "inline" | "external";
    }): Promise<{ success: boolean; logs: unknown[] }>;
};

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT_DIR = join(ROOT, "public", "hero");
// Кадры — это гигабайты PNG, поэтому по умолчанию пишем на диск проекта,
// а не в системный temp (он может быть на маленьком диске).
const WORK_ROOT = process.env.WORK_DIR || join(ROOT, ".cache");
const GENERATED_MODULE = join(
    ROOT,
    "src",
    "components",
    "sections",
    "hero-object.generated.ts",
);

const SIZE = Number(process.env.SIZE) || 1280;
const FPS = Number(process.env.FPS) || 60;
const LOOP = Number(process.env.LOOP) || 32;
const CRF = Number(process.env.CRF) || 38;
/**
 * Чем рисовать WebGL в headless Chrome:
 *  auto     — сначала пробуем реальную видеокарту (быстро, как на клиенте),
 *  software — принудительно SwiftShader (медленно, но работает всегда).
 */
const GL_MODE = process.env.GL === "software" ? "software" : "hardware";
const KEEP_FRAMES = process.env.KEEP_FRAMES === "1";
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

const CHROME_CANDIDATES = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter((p): p is string => Boolean(p));

function findChrome(): string {
    const found = CHROME_CANDIDATES.find((p) => existsSync(p));
    if (!found) {
        throw new Error(
            "Не найден Chrome/Chromium. Укажите путь через CHROME_PATH, например:\n" +
                '  CHROME_PATH="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" bun run render:hero',
        );
    }
    return found;
}

function findFreePort(): Promise<number> {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address() as AddressInfo;
            server.close(() => resolve(port));
        });
    });
}

function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

const MIME: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
};

/** Мини-сервер статики над временной папкой сборки. */
async function serveDir(dir: string) {
    const server = createServer(async (req, res) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        const rel = normalize(decodeURIComponent(url.pathname)).replace(
            /^[/\\]+/,
            "",
        );
        const file = join(dir, rel || "index.html");
        if (relative(dir, file).startsWith("..")) {
            res.writeHead(403).end("forbidden");
            return;
        }
        try {
            const body = await readFile(file);
            const ext = file.slice(file.lastIndexOf("."));
            res.writeHead(200, {
                "content-type": MIME[ext] ?? "application/octet-stream",
                "cache-control": "no-store",
            });
            res.end(body);
        } catch {
            res.writeHead(404).end("not found");
        }
    });
    await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", () => resolve()),
    );
    const { port } = server.address() as AddressInfo;
    return {
        port,
        close: () =>
            new Promise<void>((resolve) => server.close(() => resolve())),
    };
}

type CdpResult = Record<string, unknown>;

/** Минимальный CDP-клиент: одно сообщение — один id. */
class CdpClient {
    private ws: WebSocket;
    private nextId = 1;
    private pending = new Map<
        number,
        { resolve: (value: CdpResult) => void; reject: (error: Error) => void }
    >();
    private opened: Promise<void>;

    constructor(url: string) {
        this.ws = new WebSocket(url);
        this.opened = new Promise((resolve, reject) => {
            this.ws.addEventListener("open", () => resolve(), { once: true });
            this.ws.addEventListener(
                "error",
                () =>
                    reject(
                        new Error("Не удалось подключиться к Chrome DevTools"),
                    ),
                { once: true },
            );
        });
        this.ws.addEventListener("message", (event) => {
            const message = JSON.parse(String(event.data)) as {
                id?: number;
                result?: CdpResult;
                error?: { message?: string };
            };
            if (typeof message.id !== "number") return;
            const pending = this.pending.get(message.id);
            if (!pending) return;
            this.pending.delete(message.id);
            if (message.error) {
                pending.reject(new Error(message.error.message ?? "CDP error"));
            } else {
                pending.resolve(message.result ?? {});
            }
        });
    }

    async send<T extends CdpResult = CdpResult>(
        method: string,
        params: Record<string, unknown> = {},
    ): Promise<T> {
        await this.opened;
        const id = this.nextId++;
        return new Promise<T>((resolve, reject) => {
            this.pending.set(id, {
                resolve: (value) => resolve(value as T),
                reject,
            });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }

    close() {
        this.ws.close();
    }
}

async function waitForDevTools(port: number, timeoutMs = 30_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            const res = await fetch(`http://127.0.0.1:${port}/json/version`);
            if (res.ok) return;
        } catch {
            // Chrome ещё стартует
        }
        await sleep(250);
    }
    throw new Error("Chrome не поднял DevTools-порт за " + timeoutMs + " мс");
}

function killTree(pid: number) {
    if (process.platform === "win32") {
        spawnSync("taskkill", ["/pid", String(pid), "/T", "/F"], {
            stdio: "ignore",
        });
        return;
    }
    try {
        process.kill(-pid, "SIGKILL");
    } catch {
        try {
            process.kill(pid, "SIGKILL");
        } catch {
            // процесс уже завершился
        }
    }
}

async function run(cmd: string, args: string[]) {
    const exitCode = await new Promise<number>((resolve, reject) => {
        const child = spawn(cmd, args, {
            stdio: ["ignore", "inherit", "inherit"],
        });
        child.on("error", reject);
        child.on("close", (code) => resolve(code ?? 1));
    });
    if (exitCode !== 0) {
        throw new Error(`${cmd} завершился с кодом ${exitCode}`);
    }
}

async function fileSize(path: string) {
    const info = await stat(path);
    return `${(info.size / 1024 / 1024).toFixed(2)} МБ`;
}

async function main() {
    const chromePath = findChrome();
    await mkdir(WORK_ROOT, { recursive: true });
    const workDir = await mkdtemp(join(WORK_ROOT, "hero-render-"));
    const bundleDir = join(workDir, "www");
    const framesDir = join(workDir, "frames");
    const profileDir = join(workDir, "profile");
    await mkdir(bundleDir, { recursive: true });
    await mkdir(framesDir, { recursive: true });

    console.log(`[hero] Chrome: ${chromePath}`);
    console.log(
        `[hero] Кадр ${SIZE}×${SIZE}, ${FPS} fps, CRF ${CRF}, цикл ${LOOP} с`,
    );
    console.log(`[hero] WebGL: ${GL_MODE}`);

    const build = await Bun.build({
        entrypoints: [join(ROOT, "scripts", "hero-object", "render-entry.ts")],
        outdir: bundleDir,
        target: "browser",
        format: "esm",
        minify: true,
        sourcemap: "none",
    });
    if (!build.success) {
        throw new Error(
            "Не удалось собрать сцену: " + JSON.stringify(build.logs),
        );
    }

    await writeFile(
        join(bundleDir, "index.html"),
        `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}</style></head><body><script type="module" src="./render-entry.js"></script></body></html>`,
    );

    const site = await serveDir(bundleDir);
    const devtoolsPort = await findFreePort();

    const glFlags =
        GL_MODE === "software"
            ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
            : [
                  "--ignore-gpu-blocklist",
                  "--enable-unsafe-swiftshader",
                  "--use-angle=d3d11",
              ];

    const chrome = spawn(
        chromePath,
        [
            "--headless=new",
            `--remote-debugging-port=${devtoolsPort}`,
            "--remote-allow-origins=*",
            `--user-data-dir=${profileDir}`,
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--disable-background-networking",
            "--disable-background-timer-throttling",
            "--disable-renderer-backgrounding",
            "--hide-scrollbars",
            "--mute-audio",
            `--window-size=${SIZE},${SIZE}`,
            "--force-device-scale-factor=1",
            ...glFlags,
            "about:blank",
        ],
        { stdio: "ignore" },
    );

    let cdp: CdpClient | undefined;
    try {
        await waitForDevTools(devtoolsPort);

        const pageUrl = `http://127.0.0.1:${site.port}/index.html?size=${SIZE}&loop=${LOOP}`;
        const targetRes = await fetch(
            `http://127.0.0.1:${devtoolsPort}/json/new?${encodeURIComponent(pageUrl)}`,
            { method: "PUT" },
        );
        if (!targetRes.ok) {
            throw new Error(`Не удалось открыть вкладку: ${targetRes.status}`);
        }
        const target = (await targetRes.json()) as {
            webSocketDebuggerUrl: string;
        };

        cdp = new CdpClient(target.webSocketDebuggerUrl);
        await cdp.send("Page.enable");
        await cdp.send("Runtime.enable");

        // Ждём, пока сцена инициализируется (PMREM + WebGL — это несколько секунд
        // на программном рендерере SwiftShader).
        const readyDeadline = Date.now() + 120_000;
        for (;;) {
            try {
                const probe = await cdp.send<{ result?: { value?: boolean } }>(
                    "Runtime.evaluate",
                    {
                        expression:
                            "Boolean(window.__hero && window.__hero.ready)",
                        returnByValue: true,
                    },
                );
                if (probe.result?.value === true) break;
            } catch {
                // Страница ещё грузится — execution context может быть уничтожен
            }
            if (Date.now() > readyDeadline) {
                throw new Error("Сцена не инициализировалась за 120 с");
            }
            await sleep(500);
        }

        const loopSeconds = (
            await cdp.send<{ result: { value: number } }>("Runtime.evaluate", {
                expression: "window.__hero.loopSeconds",
                returnByValue: true,
            })
        ).result.value;

        const glRenderer = (
            await cdp.send<{ result: { value: string } }>("Runtime.evaluate", {
                expression: "window.__hero.glRenderer",
                returnByValue: true,
            })
        ).result.value;
        console.log(`[hero] GL_RENDERER: ${glRenderer}`);

        // Последний кадр не снимаем: он совпадает с первым (бесшовный луп).
        const totalFrames = Math.round(loopSeconds * FPS);
        console.log(
            `[hero] ${totalFrames} кадров ≈ ${loopSeconds} с. Рендерю...`,
        );

        const startedAt = Date.now();
        for (let i = 0; i < totalFrames; i++) {
            const time = (loopSeconds * i) / totalFrames;
            const shot = await cdp.send<{ result?: { value?: string } }>(
                "Runtime.evaluate",
                {
                    expression: `window.__hero.frameAt(${time.toFixed(4)})`,
                    returnByValue: true,
                },
            );
            const dataUrl = shot.result?.value;
            if (!dataUrl) {
                throw new Error(`Кадр ${i}: canvas вернул пустой ответ`);
            }
            const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
            await writeFile(
                join(framesDir, `${String(i).padStart(4, "0")}.png`),
                Buffer.from(base64, "base64"),
            );
            if (i % 48 === 0 || i === totalFrames - 1) {
                const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
                console.log(
                    `[hero] кадр ${i + 1}/${totalFrames} (${seconds} с)`,
                );
            }
        }

        await mkdir(OUT_DIR, { recursive: true });
        // Кодируем во временную папку: имя файла в public/ зависит от хеша,
        // чтобы после пересборки клиенты не получили старую версию из кэша.
        const rawVideo = join(workDir, "hero-object.webm");
        const rawPoster = join(workDir, "hero-object-poster.webp");

        console.log("[hero] Кодирую WebM (VP9 + альфа)...");
        await run(FFMPEG, [
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-framerate",
            String(FPS),
            "-i",
            join(framesDir, "%04d.png"),
            "-c:v",
            "libvpx-vp9",
            "-pix_fmt",
            "yuva420p",
            "-auto-alt-ref",
            "0",
            "-b:v",
            "0",
            "-crf",
            String(CRF),
            "-row-mt",
            "1",
            "-deadline",
            "good",
            "-cpu-used",
            "2",
            "-an",
            rawVideo,
        ]);

        console.log("[hero] Делаю постер WebP...");
        await run(FFMPEG, [
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            join(framesDir, "0000.png"),
            "-frames:v",
            "1",
            "-c:v",
            "libwebp",
            "-quality",
            "82",
            "-compression_level",
            "6",
            rawPoster,
        ]);

        const hash = createHash("sha256")
            .update(await readFile(rawVideo))
            .digest("hex")
            .slice(0, 10);
        const videoName = `hero-object-${hash}.webm`;
        const posterName = `hero-object-${hash}.webp`;
        const videoPath = join(OUT_DIR, videoName);
        const posterPath = join(OUT_DIR, posterName);
        // copyFile, а не rename: временная папка может быть на другом диске.
        await copyFile(rawVideo, videoPath);
        await copyFile(rawPoster, posterPath);

        // Убираем предыдущие версии, чтобы public/hero не разрастался.
        const legacyNames = new Set([
            "hero-object.webm",
            "hero-object-poster.webp",
        ]);
        for (const name of await readdir(OUT_DIR)) {
            const isOldVersion =
                (legacyNames.has(name) ||
                    /^hero-object-[0-9a-f]+\.(webm|webp)$/.test(name)) &&
                name !== videoName &&
                name !== posterName;
            if (isOldVersion) await rm(join(OUT_DIR, name), { force: true });
        }

        // Компонент берёт актуальные имена файлов отсюда.
        await writeFile(
            GENERATED_MODULE,
            `// Сгенерировано scripts/hero-object/render.ts — не редактировать вручную.\n` +
                `// Положить новые версии можно командой: bun run render:hero\n` +
                `export const HERO_OBJECT_VIDEO = "/hero/${videoName}";\n` +
                `export const HERO_OBJECT_POSTER = "/hero/${posterName}";\n`,
        );

        console.log(
            `[hero] Готово: ${relative(ROOT, videoPath)} — ${await fileSize(videoPath)}`,
        );
        console.log(
            `[hero] Постер: ${relative(ROOT, posterPath)} — ${await fileSize(posterPath)}`,
        );
    } finally {
        cdp?.close();
        killTree(chrome.pid ?? 0);
        await site.close();
        if (KEEP_FRAMES) {
            console.log(`[hero] Кадры оставлены в ${framesDir}`);
        } else {
            // Chrome может ещё держать файлы профиля — даём ему отпустить их.
            for (let attempt = 0; attempt < 5; attempt++) {
                try {
                    await sleep(400);
                    await rm(workDir, { recursive: true, force: true });
                    break;
                } catch {
                    // папка занята — пробуем ещё раз
                }
            }
        }
    }
}

main().catch((error) => {
    console.error(
        "[hero] Ошибка:",
        error instanceof Error ? error.message : error,
    );
    process.exit(1);
});

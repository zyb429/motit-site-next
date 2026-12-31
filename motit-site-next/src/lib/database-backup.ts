import { spawn } from "node:child_process";
import {
    createReadStream,
    createWriteStream,
} from "node:fs";
import {
    lstat,
    mkdir,
    readdir,
    rm,
    stat,
} from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { createGzip, createGunzip } from "node:zlib";
import { prisma } from "@/lib/prisma";

const BACKUP_PATTERN =
    /^motit-db-\d{8}-\d{6}-\d{3}(?:-before-restore)?\.sql\.gz$/;

export type DatabaseConfig = {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
};

export function getDatabaseConfig(): DatabaseConfig {
    const value = process.env.DATABASE_URL;

    if (!value) {
        throw new Error("DATABASE_URL не настроен");
    }

    const url = new URL(value);

    if (url.protocol !== "mysql:") {
        throw new Error("DATABASE_URL должен использовать mysql://");
    }

    const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));

    if (!database) {
        throw new Error("В DATABASE_URL не указано имя базы данных");
    }

    const port = Number(url.port || 3306);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("Некорректный порт базы данных");
    }

    return {
        host: url.hostname,
        port,
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database,
    };
}

export function getBackupDirectory(): string {
    return path.resolve(
        process.env.DATABASE_BACKUP_DIR ||
            path.join(process.cwd(), "private-backups", "database"),
    );
}

export async function ensureBackupDirectory(): Promise<string> {
    const directory = getBackupDirectory();

    await mkdir(directory, {
        recursive: true,
        mode: 0o700,
    });

    return directory;
}

export function isValidBackupId(id: string): boolean {
    return BACKUP_PATTERN.test(id);
}

export async function getBackupPath(id: string): Promise<string> {
    if (!isValidBackupId(id)) {
        throw new Error("Некорректное имя резервной копии");
    }

    const directory = await ensureBackupDirectory();
    const filePath = path.resolve(directory, id);

    if (path.dirname(filePath) !== directory) {
        throw new Error("Недопустимый путь к резервной копии");
    }

    return filePath;
}

function createBackupFileName(suffix = ""): string {
    const now = new Date();

    const date = [
        now.getUTCFullYear(),
        String(now.getUTCMonth() + 1).padStart(2, "0"),
        String(now.getUTCDate()).padStart(2, "0"),
    ].join("");

    const time = [
        String(now.getUTCHours()).padStart(2, "0"),
        String(now.getUTCMinutes()).padStart(2, "0"),
        String(now.getUTCSeconds()).padStart(2, "0"),
    ].join("");

    const milliseconds = String(now.getUTCMilliseconds()).padStart(3, "0");

    return `motit-db-${date}-${time}-${milliseconds}${suffix}.sql.gz`;
}

function getClientEnvironment(config: DatabaseConfig) {
    return {
        ...process.env,
        MYSQL_PWD: config.password,
    };
}

function getClientArguments(config: DatabaseConfig): string[] {
    return [
        "--host",
        config.host,
        "--port",
        String(config.port),
        "--user",
        config.user,
    ];
}

async function runDump(filePath: string): Promise<void> {
    const config = getDatabaseConfig();

    const executable =
        process.env.MARIADB_DUMP_BIN || "mariadb-dump";

    const args = [
        ...getClientArguments(config),
        "--single-transaction",
        "--quick",
        "--routines",
        "--triggers",
        "--events",
        "--hex-blob",
        "--default-character-set=utf8mb4",
        "--databases",
        config.database,
    ];

    const child = spawn(executable, args, {
        env: getClientEnvironment(config),
        stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
        stderr += chunk;
    });

    const exitPromise = new Promise<{
        code: number | null;
        error?: Error;
    }>((resolve) => {
        child.once("error", (error) => {
            resolve({ code: null, error });
        });

        child.once("close", (code) => {
            resolve({ code });
        });
    });

    try {
        await pipeline(
            child.stdout,
            createGzip({ level: 6 }),
            createWriteStream(filePath, {
                flags: "wx",
                mode: 0o600,
            }),
        );

        const result = await exitPromise;

        if (result.error) {
            throw result.error;
        }

        if (result.code !== 0) {
            throw new Error(
                stderr.trim() ||
                    `mariadb-dump завершился с кодом ${result.code}`,
            );
        }
    } catch (error) {
        child.kill();

        await rm(filePath, { force: true }).catch(() => undefined);

        throw error;
    }
}

export async function createDatabaseBackup(
    suffix = "",
): Promise<{
    id: string;
    size: number;
    createdAt: string;
}> {
    const directory = await ensureBackupDirectory();
    const id = createBackupFileName(suffix);
    const filePath = path.join(directory, id);

    await runDump(filePath);

    const fileInfo = await stat(filePath);

    return {
        id,
        size: fileInfo.size,
        createdAt: fileInfo.mtime.toISOString(),
    };
}

export async function listDatabaseBackups() {
    const directory = await ensureBackupDirectory();
    const entries = await readdir(directory, {
        withFileTypes: true,
    });

    const backups = [];

    for (const entry of entries) {
        if (!entry.isFile() || !isValidBackupId(entry.name)) {
            continue;
        }

        const filePath = path.join(directory, entry.name);
        const fileInfo = await stat(filePath);

        backups.push({
            id: entry.name,
            size: fileInfo.size,
            createdAt: fileInfo.mtime.toISOString(),
        });
    }

    return backups.sort(
        (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
    );
}

export async function deleteDatabaseBackup(id: string): Promise<void> {
    const filePath = await getBackupPath(id);

    // Не разрешаем удалять каталоги и символические ссылки.
    const fileInfo = await lstat(filePath);

    if (!fileInfo.isFile() || fileInfo.isSymbolicLink()) {
        throw new Error("Недопустимый тип файла резервной копии");
    }

    await rm(filePath, {
        force: false,
    });
}

export async function restoreDatabaseBackup(
    filePath: string,
): Promise<void> {
    const config = getDatabaseConfig();

    const executable =
        process.env.MARIADB_BIN || "mariadb";

    const args = [
        ...getClientArguments(config),
        "--default-character-set=utf8mb4",
    ];

    const child = spawn(executable, args, {
        env: getClientEnvironment(config),
        stdio: ["pipe", "ignore", "pipe"],
    });

    let stderr = "";

    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
        stderr += chunk;
    });

    const exitPromise = new Promise<{
        code: number | null;
        error?: Error;
    }>((resolve) => {
        child.once("error", (error) => {
            resolve({ code: null, error });
        });

        child.once("close", (code) => {
            resolve({ code });
        });
    });

    try {
        await pipeline(
            createReadStream(filePath),
            createGunzip(),
            child.stdin,
        );

        const result = await exitPromise;

        if (result.error) {
            throw result.error;
        }

        if (result.code !== 0) {
            throw new Error(
                stderr.trim() ||
                    `mariadb завершился с кодом ${result.code}`,
            );
        }
    } catch (error) {
        child.kill();
        throw error;
    }
}

export async function getDatabaseStatus() {
    const startedAt = Date.now();

    const rows = await prisma.$queryRaw<
        Array<{
            version: string;
            databaseName: string;
            serverTime: Date;
        }>
    >`
        SELECT
            VERSION() AS version,
            DATABASE() AS databaseName,
            NOW() AS serverTime
    `;

    const row = rows[0];

    if (!row) {
        throw new Error("База данных не вернула информацию");
    }

    return {
        connected: true,
        version: row.version,
        database: row.databaseName,
        serverTime: row.serverTime,
        responseTime: Date.now() - startedAt,
    };
}

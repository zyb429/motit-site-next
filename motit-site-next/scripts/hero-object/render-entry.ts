/**
 * Точка входа, которая открывается в headless-браузере при рендере видео.
 * Наружу отдаёт только `window.__hero` — через него офлайн-рендер просит
 * отрисовать кадр и получить его PNG с прозрачным фоном.
 */
import { createHeroScene, LOOP_SECONDS } from "./scene";

declare global {
    interface Window {
        __hero?: {
            ready: boolean;
            loopSeconds: number;
            /** Строка GL_RENDERER — для логов, кто именно рисует кадры. */
            glRenderer: string;
            /** Отрисовать кадр в момент `time` и вернуть PNG data URL. */
            frameAt: (time: number) => string;
        };
    }
}

const params = new URLSearchParams(window.location.search);
const size = Number(params.get("size")) || 720;
const loopSeconds = Number(params.get("loop")) || LOOP_SECONDS;

document.body.style.margin = "0";
document.body.style.padding = "0";
document.body.style.background = "transparent";
document.documentElement.style.background = "transparent";

const scene = createHeroScene(size, size, loopSeconds);
const canvas = scene.canvas;
canvas.style.width = `${size}px`;
canvas.style.height = `${size}px`;
canvas.style.display = "block";
document.body.appendChild(canvas);

// Для логов офлайн-рендера: понять, рисует реальная видеокарта или SwiftShader.
const gl = canvas.getContext("webgl2");
const debugInfo = gl?.getExtension("WEBGL_debug_renderer_info");
const glRenderer = gl
    ? String(gl.getParameter(debugInfo?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER))
    : "unknown";

window.__hero = {
    ready: true,
    loopSeconds,
    glRenderer,
    frameAt(time: number) {
        scene.renderAt(time);
        return canvas.toDataURL("image/png");
    },
};

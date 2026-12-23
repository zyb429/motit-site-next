import type { CSSProperties } from "react";
import { HERO_OBJECT_POSTER, HERO_OBJECT_VIDEO } from "./hero-object.generated";

/**
 * 3D-объект hero.
 *
 * Раньше здесь был WebGL-рендер на клиенте (three.js: тор-узел, кольца,
 * частицы), который постоянно крутил requestAnimationFrame и заметно грузил
 * слабые устройства. Теперь сцена рендерится заранее на сервере в
 * зацикленный ролик с прозрачным фоном (см. scripts/hero-object), а браузер
 * только декодирует видео — это аппаратное декодирование, почти без нагрузки
 * на CPU/GPU и без three.js в клиентском бандле.
 *
 * Компонент намеренно без "use client": разметка приходит из SSR.
 * Пересобрать ролик: bun run render:hero
 */
export default function HeroObject() {
    return (
        <div
            className="hero-object"
            aria-hidden="true"
            style={
                {
                    "--hero-object-poster": `url("${HERO_OBJECT_POSTER}")`,
                } as CSSProperties
            }
        >
            <video
                className="hero-object__video"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                poster={HERO_OBJECT_POSTER}
                disablePictureInPicture
                tabIndex={-1}
            >
                <source src={HERO_OBJECT_VIDEO} type="video/webm" />
            </video>
        </div>
    );
}

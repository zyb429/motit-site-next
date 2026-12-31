"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import HeroObject from "@/components/sections/HeroObject";

if (typeof window !== "undefined") gsap.registerPlugin(ScrollTrigger);

export type HeroProps = {
    label: string;
    title: string;
    subtitle: string;
    desc: string;
    ctaLabel: string;
    ctaHref: string;
    imageUrl: string | null;
};

export default function Hero({
    label,
    title,
    subtitle,
    desc,
    ctaLabel,
    ctaHref,
    imageUrl,
}: HeroProps) {
    const sectionRef = useRef<HTMLElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const section = sectionRef.current;
        const content = contentRef.current;
        if (!section || !content) return;
        if (typeof document !== "undefined" && document.querySelector(".Puck"))
            return;

        // Без lagSmoothing таймлайн не уходит в slow-motion после фоновой паузы вкладки
        gsap.ticker.lagSmoothing(0);

        const ctx = gsap.context(() => {
            const tl = gsap.timeline({ delay: 0.4 });
            tl.from(".hero-label", {
                opacity: 0,
                y: 30,
                duration: 0.6,
                ease: "power3.out",
            })
                .from(
                    ".hero-title",
                    { opacity: 0, y: 50, duration: 0.8, ease: "power3.out" },
                    "-=0.3",
                )
                .from(
                    ".hero-subtitle",
                    { opacity: 0, y: 40, duration: 0.7, ease: "power3.out" },
                    "-=0.4",
                )
                .from(
                    ".hero-desc",
                    { opacity: 0, y: 30, duration: 0.6, ease: "power3.out" },
                    "-=0.3",
                )
                .from(
                    ".hero-cta",
                    { opacity: 0, y: 20, duration: 0.5, ease: "power3.out" },
                    "-=0.2",
                );
            gsap.to(content, {
                y: -60,
                opacity: 0,
                ease: "none",
                scrollTrigger: {
                    trigger: section,
                    start: "top top",
                    end: "bottom top",
                    scrub: true,
                },
            });
        }, section);

        return () => ctx.revert();
    }, []);

    const handleCtaClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (!ctaHref) return;
        if (ctaHref.startsWith("#")) {
            e.preventDefault();
            document
                .querySelector(ctaHref)
                ?.scrollIntoView({ behavior: "smooth" });
        }
    };

    return (
        <section
            ref={sectionRef}
            id="hero"
            className="relative min-h-[100dvh] flex items-center overflow-hidden bg-(--bg-primary) transition-colors duration-300"
        >
            {/* Мягкое свечение и анимированный 3D-объект справа от текста */}
            <div className="hero-glow" aria-hidden="true" />
            <div
                className="pointer-events-none absolute right-0 top-10 z-[1] h-40 w-40 sm:top-12 sm:h-64 sm:w-64 lg:top-0 lg:h-full lg:w-[46%]"
                aria-hidden="true"
            >
                <HeroObject />
            </div>
            <div
                ref={contentRef}
                className="relative z-[2] content-container w-full pt-20"
            >
                <span className="hero-label section-label block mb-4">
                    {label}
                </span>
                <h1
                    className="hero-title font-extrabold tracking-[-0.03em] leading-[1.02] text-(--text-primary)"
                    style={{ fontSize: "clamp(2.8rem, 7vw, 5.5rem)" }}
                >
                    {title}
                </h1>
                <h2
                    className="hero-subtitle gradient-text mt-3 max-w-[560px] font-bold tracking-[-0.02em] leading-[1.1]"
                    style={{ fontSize: "clamp(1.7rem, 3.5vw, 2.6rem)" }}
                >
                    {subtitle}
                </h2>
                <p className="hero-desc mt-6 max-w-[560px] text-base md:text-lg leading-relaxed text-(--text-primary) opacity-80">
                    {desc}
                </p>
                <div className="hero-cta mt-10 flex flex-wrap gap-4">
                    {ctaLabel && (
                        <a
                            href={ctaHref || "#directions"}
                            onClick={handleCtaClick}
                            className="btn-primary"
                        >
                            {ctaLabel}
                        </a>
                    )}
                    <a
                        href="https://help.motit.by"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-secondary"
                    >
                        Техподдержка
                    </a>
                </div>
                {imageUrl && (
                    <img
                        src={imageUrl}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover -z-10 opacity-30"
                    />
                )}
            </div>
        </section>
    );
}

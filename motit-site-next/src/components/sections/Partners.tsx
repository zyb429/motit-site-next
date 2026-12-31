"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import Image from "next/image";

export type PartnersProps = {
    label: string;
    title: string;
    subtitle: string;
    footerText: string;
    footerButtonLabel: string;
    footerButtonHref: string;
    items: Array<{ name: string; logo: string; website: string }>;
};

export default function Partners({
    label,
    title,
    subtitle,
    footerText,
    footerButtonLabel,
    footerButtonHref,
    items,
}: PartnersProps) {
    const trackRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [startX, setStartX] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const doubled = [...(items ?? []), ...(items ?? [])];

    useEffect(() => {
        const track = trackRef.current;
        if (!track || isDragging) return;

        let animId: number;
        let pos = track.scrollLeft || 0;
        const speed = 0.4;

        const animate = () => {
            if (!isDragging) {
                pos += speed;
                const maxScroll = track.scrollWidth / 2;
                if (pos >= maxScroll) pos = 0;
                track.scrollLeft = pos;
            }
            animId = requestAnimationFrame(animate);
        };

        animId = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animId);
    }, [isDragging]);

    const handleMouseDown = useCallback((e: React.MouseEvent) => {
        setIsDragging(true);
        setStartX(e.pageX - (trackRef.current?.offsetLeft || 0));
        setScrollLeft(trackRef.current?.scrollLeft || 0);
    }, []);

    const handleMouseMove = useCallback(
        (e: React.MouseEvent) => {
            if (!isDragging || !trackRef.current) return;
            e.preventDefault();
            const x = e.pageX - (trackRef.current.offsetLeft || 0);
            const walk = (x - startX) * 1.5;
            trackRef.current.scrollLeft = scrollLeft - walk;
        },
        [isDragging, startX, scrollLeft],
    );

    const handleMouseUp = useCallback(() => setIsDragging(false), []);

    const handleTouchStart = useCallback((e: React.TouchEvent) => {
        setIsDragging(true);
        setStartX(e.touches[0].pageX - (trackRef.current?.offsetLeft || 0));
        setScrollLeft(trackRef.current?.scrollLeft || 0);
    }, []);

    const handleTouchMove = useCallback(
        (e: React.TouchEvent) => {
            if (!isDragging || !trackRef.current) return;
            const x = e.touches[0].pageX - (trackRef.current.offsetLeft || 0);
            const walk = (x - startX) * 1.5;
            trackRef.current.scrollLeft = scrollLeft - walk;
        },
        [isDragging, startX, scrollLeft],
    );

    const isExternal = footerButtonHref?.startsWith("http");

    return (
        <section className="section-padding bg-(--bg-primary) transition-colors duration-300">
            <div className="content-container">
                <div className="text-center mb-10 md:mb-14">
                    <span className="section-label block mb-3">{label}</span>
                    <h2 className="section-title mb-4 text-(--text-primary)">
                        {title}
                    </h2>
                    <p className="section-subtitle max-w-[600px] mx-auto text-(--text-secondary)">
                        {subtitle}
                    </p>
                </div>
            </div>

            <div
                ref={trackRef}
                className="flex gap-4 md:gap-5 overflow-x-hidden cursor-grab active:cursor-grabbing select-none px-5 md:px-10"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleMouseUp}
                style={{
                    scrollbarWidth: "none",
                    overflowY: "visible",
                    paddingTop: "10px",
                    paddingBottom: "10px",
                }}
            >
                {doubled.map((partner, index) => {
                    const isHovered = hoveredIndex === index;
                    return (
                        <a
                            key={index}
                            href={partner.website || "#"}
                            target={partner.website ? "_blank" : undefined}
                            rel={
                                partner.website
                                    ? "noopener noreferrer"
                                    : undefined
                            }
                            className="shrink-0 group relative transition-all duration-150"
                            style={{
                                width: "clamp(150px, 18vw, 210px)",
                                backgroundColor: isHovered
                                    ? "var(--bg-card-hover)"
                                    : "var(--bg-card)",
                                border: `1px solid ${isHovered ? "var(--border-hover)" : "var(--border)"}`,
                                borderRadius: "20px",
                                transform: isHovered
                                    ? "translateY(-4px) scale(1.03)"
                                    : "translateY(0) scale(1)",
                                zIndex: isHovered ? 10 : 1,
                                position: "relative",
                                transition:
                                    "transform 0.15s ease-out, background-color 0.15s ease-out, border-color 0.15s ease-out",
                            }}
                            onMouseEnter={() => setHoveredIndex(index)}
                            onMouseLeave={() => setHoveredIndex(null)}
                            onClick={(e) => isDragging && e.preventDefault()}
                            draggable={false}
                        >
                            <div className="flex flex-col items-center justify-center p-4">
                                <div
                                    className="w-full aspect-3/2 rounded-xl flex items-center justify-center mb-2 p-2 overflow-hidden relative"
                                    style={{ backgroundColor: "#ffffff" }}
                                >
                                    {partner.logo && (
                                        <Image
                                            src={partner.logo}
                                            alt={partner.name}
                                            fill
                                            sizes="(max-width: 768px) 150px, 210px"
                                            className="z-1 object-contain"
                                            style={{
                                                opacity: isHovered ? 1 : 0.75,
                                                filter: isHovered
                                                    ? "none"
                                                    : "grayscale(1)",
                                                transition:
                                                    "filter 0.15s ease-out, opacity 0.15s ease-out",
                                            }}
                                            loading="lazy"
                                            draggable={false}
                                        />
                                    )}
                                </div>
                                <span className="text-xs md:text-sm font-medium text-center whitespace-nowrap text-(--text-primary)">
                                    {partner.name}
                                </span>
                            </div>
                        </a>
                    );
                })}
            </div>

            <div className="text-center mt-10 md:mt-12">
                <p className="text-sm mb-3 text-(--text-muted)">{footerText}</p>
                <a
                    href={footerButtonHref || "#contact"}
                    target={isExternal ? "_blank" : undefined}
                    rel={isExternal ? "noopener noreferrer" : undefined}
                    className="btn-ghost text-xs"
                >
                    {footerButtonLabel}
                </a>
            </div>
        </section>
    );
}

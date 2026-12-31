
"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import {
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    FileText,
    Quote,
} from "lucide-react";
import type { CertificateFileValue } from "@/components/puck/CertificateFileField";

export type TestimonialItem = {
    id?: string;
    clientUuid?: string;
    name: string;
    avatar?: string | null;
    company: string;
    companyUrl?: string;
    text: string;
    file?: CertificateFileValue;
};

export type TestimonialsProps = {
    label: string;
    title: string;
    subtitle: string;
    items: TestimonialItem[];
};

function resolveFileUrl(file: CertificateFileValue | undefined) {
    if (!file) return "";
    if (typeof file === "string") return file;
    return file.url ?? "";
}

function resolveFileName(file: CertificateFileValue | undefined) {
    if (!file || typeof file === "string") return "";
    return file.name ?? "";
}

function getInitials(name: string) {
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}

export default function Testimonials({
    label,
    title,
    subtitle,
    items,
}: TestimonialsProps) {
    const trackRef = useRef<HTMLDivElement>(null);

    const [isDragging, setIsDragging] = useState(false);
    const [startX, setStartX] = useState(0);
    const [scrollLeft, setScrollLeft] = useState(0);
    const [isOverflowing, setIsOverflowing] = useState(false);

    const list = items ?? [];

    // Определяем, помещаются ли карточки в видимую область.
    useEffect(() => {
        const track = trackRef.current;

        if (!track) return;

        const updateOverflow = () => {
            const hasOverflow =
                track.scrollWidth > track.clientWidth + 1;

            setIsOverflowing(hasOverflow);
        };

        // Первоначальная проверка.
        updateOverflow();

        // Отслеживаем изменение размеров контейнера и карточек.
        const observer = new ResizeObserver(updateOverflow);

        observer.observe(track);

        Array.from(track.children).forEach((child) => {
            observer.observe(child);
        });

        return () => {
            observer.disconnect();
        };
    }, [list.length]);

    const handleDragStart = useCallback((pageX: number) => {
        const track = trackRef.current;

        if (!track) return;

        setIsDragging(true);
        setStartX(pageX);
        setScrollLeft(track.scrollLeft);
    }, []);

    const handleDragMove = useCallback(
        (pageX: number) => {
            const track = trackRef.current;

            if (!isDragging || !track) return;

            track.scrollLeft =
                scrollLeft - (pageX - startX) * 1.5;
        },
        [isDragging, scrollLeft, startX],
    );

    const handleDragEnd = useCallback(() => {
        setIsDragging(false);
    }, []);

    const scrollByCard = (direction: 1 | -1) => {
        const track = trackRef.current;

        if (!track) return;

        const card = track.firstElementChild as HTMLElement | null;
        const step = (card?.offsetWidth ?? 320) + 20;

        track.scrollBy({
            left: direction * step,
            behavior: "smooth",
        });
    };

    return (
        <section className="section-padding bg-(--bg-primary) transition-colors duration-300">
            <div className="content-container">
                <div className="text-center mb-10 md:mb-14">
                    <span className="section-label block mb-3">
                        {label}
                    </span>

                    <h2 className="section-title mb-4 text-(--text-primary)">
                        {title}
                    </h2>

                    <p className="section-subtitle max-w-[600px] mx-auto text-(--text-secondary)">
                        {subtitle}
                    </p>
                </div>
            </div>

            <div className="relative">
                <div
                    ref={trackRef}
                    className={`flex gap-4 md:gap-5 overflow-x-auto cursor-grab active:cursor-grabbing select-none px-5 md:px-10 py-3 ${
                        isOverflowing
                            ? "justify-start"
                            : "justify-center"
                    }`}
                    style={{ scrollbarWidth: "none" }}
                    onMouseDown={(e) => {
                        if (e.button !== 0) return;
                        handleDragStart(e.pageX);
                    }}
                    onMouseMove={(e) => {
                        if (!isDragging) return;

                        e.preventDefault();
                        handleDragMove(e.pageX);
                    }}
                    onMouseUp={handleDragEnd}
                    onMouseLeave={handleDragEnd}
                    onTouchStart={(e) =>
                        handleDragStart(e.touches[0].pageX)
                    }
                    onTouchMove={(e) =>
                        handleDragMove(e.touches[0].pageX)
                    }
                    onTouchEnd={handleDragEnd}
                    onTouchCancel={handleDragEnd}
                >
                    {list.map((item, index) => {
                        const fileUrl = resolveFileUrl(item.file);
                        const fileName =
                            resolveFileName(item.file) || "Документ";
                        const initials = getInitials(item.name);

                        return (
                            <article
                                key={item.id ?? index}
                                className="shrink-0 flex flex-col rounded-[20px] border border-(--border) bg-(--bg-card) p-6 md:p-7 transition-colors duration-150 hover:border-(--border-hover)"
                                style={{
                                    width: "clamp(280px, 30vw, 380px)",
                                }}
                            >
                                <div className="flex items-center gap-4 mb-5">
                                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-(--accent-dim) flex items-center justify-center">
                                        {item.avatar ? (
                                            <img
                                                src={item.avatar}
                                                alt={item.name}
                                                className="h-full w-full object-cover"
                                                loading="lazy"
                                                draggable={false}
                                            />
                                        ) : (
                                            <span className="text-sm font-semibold text-(--accent)">
                                                {initials || (
                                                    <Quote size={20} />
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    <div className="min-w-0">
                                        <h3 className="font-semibold text-base truncate text-(--text-primary)">
                                            {item.name}
                                        </h3>

                                        {item.company &&
                                            (item.companyUrl ? (
                                                <a
                                                    href={item.companyUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    draggable={false}
                                                    onClick={(e) =>
                                                        isDragging &&
                                                        e.preventDefault()
                                                    }
                                                    className="text-xs text-(--accent) truncate inline-block max-w-full hover:underline"
                                                >
                                                    {item.company}
                                                </a>
                                            ) : (
                                                <p className="text-xs text-(--text-muted) truncate">
                                                    {item.company}
                                                </p>
                                            ))}
                                    </div>
                                </div>

                                <p className="text-sm leading-relaxed text-(--text-secondary) line-clamp-6 flex-1">
                                    {item.text}
                                </p>

                                {fileUrl && (
                                    <a
                                        href={fileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        draggable={false}
                                        onClick={(e) =>
                                            isDragging &&
                                            e.preventDefault()
                                        }
                                        className="group mt-5 block overflow-hidden rounded-xl border border-(--border) bg-white"
                                    >
                                        <div className="relative aspect-[4/3] w-full overflow-hidden pointer-events-none">
                                            <iframe
                                                src={`${fileUrl}#page=1&toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                                                title={fileName}
                                                tabIndex={-1}
                                                loading="lazy"
                                                className="absolute inset-0 h-full w-full border-0"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-(--border) bg-(--bg-card)">
                                            <span className="flex min-w-0 items-center gap-2 text-xs text-(--text-secondary)">
                                                <FileText
                                                    size={14}
                                                    className="shrink-0 text-(--accent)"
                                                />

                                                <span className="truncate">
                                                    {fileName}
                                                </span>
                                            </span>

                                            <ExternalLink
                                                size={14}
                                                className="shrink-0 text-(--text-muted) group-hover:text-(--accent) transition-colors"
                                            />
                                        </div>
                                    </a>
                                )}
                            </article>
                        );
                    })}
                </div>

                {isOverflowing && list.length > 1 && (
                    <div className="hidden md:flex justify-center gap-3 mt-6">
                        <button
                            type="button"
                            onClick={() => scrollByCard(-1)}
                            aria-label="Назад"
                            className="h-10 w-10 rounded-full border border-(--border) bg-(--bg-card) flex items-center justify-center text-(--text-primary) hover:border-(--accent) hover:text-(--accent) transition-colors"
                        >
                            <ChevronLeft size={18} />
                        </button>

                        <button
                            type="button"
                            onClick={() => scrollByCard(1)}
                            aria-label="Вперёд"
                            className="h-10 w-10 rounded-full border border-(--border) bg-(--bg-card) flex items-center justify-center text-(--text-primary) hover:border-(--accent) hover:text-(--accent) transition-colors"
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}

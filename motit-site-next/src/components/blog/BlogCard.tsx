"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
    useCallback,
    useEffect,
    useState,
    type KeyboardEvent,
    type MouseEvent,
} from "react";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { useIsMobile } from "@/hooks/use-mobile";
import { ArrowUpRight, Calendar, Clock, User, X } from "lucide-react";
import type { View } from "@/lib/view";
import type { PostListItem, PostPerson } from "@/lib/db/posts";
import { formatDate } from "@/lib/format-date";
import type { LanguageCode } from "@/lib/i18n";

interface BlogCardProps {
    post: PostListItem;
    className?: string;
    variant?: View;
    timezone?: string;
    locale?: LanguageCode;
}

const extractText = (content: unknown): string => {
    if (!content) return "";

    if (typeof content === "string") {
        const trimmed = content.trim();

        if (trimmed.startsWith("<")) {
            return trimmed.replace(/<[^>]*>/g, " ");
        }

        try {
            return extractText(JSON.parse(trimmed));
        } catch {
            return trimmed;
        }
    }

    if (Array.isArray(content)) {
        return content.map(extractText).join(" ");
    }

    if (typeof content === "object") {
        const node = content as {
            type?: string;
            text?: string;
            content?: unknown[];
            children?: unknown[];
        };

        if (node.type === "text" && typeof node.text === "string") {
            return node.text;
        }

        if (Array.isArray(node.content)) {
            return node.content.map(extractText).join(" ");
        }

        if (Array.isArray(node.children)) {
            return node.children.map(extractText).join(" ");
        }

        if (typeof node.text === "string") {
            return node.text;
        }
    }

    return "";
};

function AuthorAvatar({
    person,
    size = "sm",
}: {
    person: PostPerson;
    size?: "sm" | "md";
}) {
    const dimensions = size === "sm" ? "h-6 w-6" : "h-8 w-8";

    if (person.avatar_url) {
        return (
            <Image
                src={person.avatar_url}
                alt={person.full_name || person.username}
                width={size === "sm" ? 24 : 32}
                height={size === "sm" ? 24 : 32}
                className={`${dimensions} rounded-full object-cover ring-2 ring-(--bg-card)`}
            />
        );
    }

    return (
        <span
            className={`${dimensions} flex items-center justify-center rounded-full bg-(--bg-secondary) text-(--text-secondary) ring-2 ring-(--bg-card)`}
        >
            <User size={size === "sm" ? 12 : 15} />
        </span>
    );
}

function AuthorPicker({
    authors,
    onClose,
    onSelect,
}: {
    authors: PostPerson[];
    onClose: () => void;
    onSelect: (person: PostPerson) => void;
}) {
    useEffect(() => {
        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        const previousOverflow = document.body.style.overflow;

        document.addEventListener("keydown", handleKeyDown);
        document.body.style.overflow = "hidden";

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="author-picker-title"
                className="w-full max-w-sm overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) shadow-2xl"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-3 border-b border-(--border) px-4 py-3">
                    <h3
                        id="author-picker-title"
                        className="text-sm font-semibold text-(--text-primary)"
                    >
                        Выберите автора
                    </h3>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                        aria-label="Закрыть"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="max-h-[60vh] overflow-y-auto p-1.5">
                    {authors.map((person) => (
                        <button
                            key={`${person.id}-${person.role}`}
                            type="button"
                            onClick={() => onSelect(person)}
                            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-(--bg-secondary)"
                        >
                            <AuthorAvatar person={person} size="md" />

                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-(--text-primary)">
                                    {person.full_name || person.username}
                                </span>

                                <span className="block truncate text-xs text-(--text-muted)">
                                    @{person.username}
                                </span>
                            </span>

                            {person.role === "viewer" && (
                                <span className="shrink-0 rounded-full bg-(--bg-secondary) px-2 py-0.5 text-[10px] text-(--text-muted)">
                                    наблюдатель
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

export function BlogCard({
    post,
    className = "",
    variant = "list",
    timezone = "Europe/Minsk",
    locale = "ru",
}: BlogCardProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { saveScrollPosition } = useScrollRestoration();
    const isMobile = useIsMobile();

    const [authorPickerOpen, setAuthorPickerOpen] = useState(false);

    const effectiveVariant: View = isMobile ? "list" : variant;

    const closeAuthorPicker = useCallback(() => {
        setAuthorPickerOpen(false);
    }, []);

    if (!post) return null;

    const isDraft = post.post_status === "draft";
    const title = post.title || "Без названия";
    const slug = post.slug || "";
    const excerpt = post.excerpt || "";
    const publishedAt = post.publishedAt || post.updatedAt || null;

    const categories = (post.categories || []).map((category) => ({
        name: category.name ?? "",
        slug: category.slug ?? "",
    }));

    const authors = post.authors ?? [];

    if (!slug) return null;

    const sortedCategories = [...categories].sort((a, b) =>
        a.name.localeCompare(b.name),
    );

    const dateOptions = {
        day: "numeric" as const,
        month: "long" as const,
        year: "numeric" as const,
    };

    const formatPublished = (dateString: string | null) =>
        dateString
            ? formatDate(dateString, timezone, locale, dateOptions)
            : null;

    const getReadingTime = () => {
        const rawContent = post.content;
        const textToCount = rawContent
            ? extractText(rawContent)
            : extractText(excerpt);

        const words = textToCount.trim().split(/\s+/).filter(Boolean).length;

        return Math.max(1, Math.ceil(words / 200));
    };

    // Переход к статье и сохранение позиции прокрутки.
    const openPost = () => {
        saveScrollPosition();

        const params = new URLSearchParams(searchParams.toString());

        // Номер страницы не нужен на странице отдельной статьи.
        params.delete("page");

        const queryString = params.toString();
        const postUrl = `/blog/${slug}${queryString ? `?${queryString}` : ""}`;

        router.push(postUrl);
    };

    const openAuthor = (person: PostPerson) => {
        closeAuthorPicker();
        router.push(`/authors/${person.username}`);
    };

    const handleAuthorsClick = (event: MouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();

        if (authors.length === 1) {
            openAuthor(authors[0]);
            return;
        }

        if (authors.length > 1) {
            setAuthorPickerOpen(true);
        }
    };

    const handleCategoryClick = (categorySlug: string) => {
        return (event: MouseEvent<HTMLButtonElement>) => {
            event.stopPropagation();
            router.push(`/blog?category=${encodeURIComponent(categorySlug)}`);
        };
    };

    // Не открываем статью при нажатии на вложенные кнопки.
    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (event.target !== event.currentTarget) return;

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPost();
        }
    };

    const renderAuthors = () => {
        if (!authors.length) return null;

        const authorLabel =
            authors.length === 1
                ? authors[0].full_name || authors[0].username
                : authors
                      .map((person) => person.full_name || person.username)
                      .join(", ");

        return (
            <button
                type="button"
                onClick={handleAuthorsClick}
                title={
                    authors.length === 1
                        ? authorLabel
                        : `Выбрать автора (${authors.length})`
                }
                aria-label={
                    authors.length === 1
                        ? `Автор: ${authorLabel}`
                        : `Выбрать одного из ${authors.length} авторов`
                }
                className="relative z-10 flex min-w-0 max-w-full flex-1 items-center gap-2 overflow-hidden text-left transition-colors hover:text-(--accent)"
            >
                <span className="flex shrink-0 items-center -space-x-2">
                    {authors.slice(0, 3).map((person) => (
                        <span
                            key={`${person.id}-${person.role}`}
                            className="rounded-full"
                        >
                            <AuthorAvatar person={person} />
                        </span>
                    ))}

                    {authors.length > 3 && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-(--bg-secondary) text-[9px] font-semibold text-(--text-secondary) ring-2 ring-(--bg-card)">
                            +{authors.length - 3}
                        </span>
                    )}
                </span>

                <span className="block min-w-0 flex-1 truncate text-xs text-(--text-secondary) transition-colors group-hover:text-(--accent)">
                    {authors.length === 1
                        ? authorLabel
                        : `${authors.length} автора`}
                </span>
            </button>
        );
    };

    const renderCategories = () => {
        if (!sortedCategories.length) {
            return (
                <span className="inline-flex items-center rounded-full border border-(--border) bg-(--bg-secondary) px-2 py-0.5 text-[11px] font-medium text-(--text-muted)">
                    Без категории
                </span>
            );
        }

        return (
            <div className="flex flex-wrap items-center gap-1.5">
                {sortedCategories.slice(0, 2).map((category) => (
                    <button
                        key={category.slug || category.name}
                        type="button"
                        onClick={handleCategoryClick(category.slug)}
                        className="relative z-10 max-w-full truncate rounded-full border border-(--accent)/20 bg-(--accent-dim) px-2.5 py-1 text-[10px] font-semibold tracking-wide text-(--accent) transition-colors hover:border-(--accent) hover:bg-(--accent) hover:text-white"
                    >
                        {category.name}
                    </button>
                ))}

                {sortedCategories.length > 2 && (
                    <span className="text-[10px] font-medium text-(--text-muted)">
                        +{sortedCategories.length - 2}
                    </span>
                )}
            </div>
        );
    };

    const renderFeaturedImage = () => (
        <div className="relative h-full w-full overflow-hidden bg-(--bg-primary)">
            {post.featuredImage?.url ? (
                <Image
                    src={post.featuredImage.url}
                    alt={post.title || "Превью"}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    sizes={
                        effectiveVariant === "list"
                            ? "(max-width: 768px) 100vw, 280px"
                            : "(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    }
                />
            ) : (
                <div className="flex h-full w-full items-center justify-center">
                    <span className="text-3xl opacity-20">📄</span>
                </div>
            )}

            {isDraft && (
                <span className="absolute right-2.5 top-2.5 z-10 rounded-full bg-yellow-500/95 px-2.5 py-1 text-[10px] font-semibold text-black shadow-sm">
                    Черновик
                </span>
            )}
        </div>
    );

    const renderCardFooter = () => (
        <div className="mt-auto flex min-w-0 items-center justify-between gap-2 border-t border-(--border) pt-3">
            {renderAuthors()}

            <div className="flex shrink-0 items-center gap-2 text-[11px] text-(--text-muted)">
                <span className="flex items-center gap-1 whitespace-nowrap">
                    <Clock size={12} className="text-(--accent)" />
                    {getReadingTime()} мин
                </span>

                {publishedAt && (
                    <span className="flex items-center gap-1 whitespace-nowrap">
                        <Calendar size={12} className="text-(--accent)" />
                        {formatPublished(publishedAt)}
                    </span>
                )}
            </div>
        </div>
    );

    const renderReadMore = () => (
        <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-(--accent) transition-all duration-200 group-hover:translate-x-0.5">
                Читать далее
            </span>

            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-(--border) text-(--accent) transition-all duration-200 group-hover:border-(--accent) group-hover:bg-(--accent-dim)">
                <ArrowUpRight size={13} />
            </span>
        </div>
    );

    // ============================================================
    // LIST
    // ============================================================

    if (effectiveVariant === "list") {
        return (
            <>
                <article
                    role="link"
                    tabIndex={0}
                    onClick={openPost}
                    onKeyDown={handleKeyDown}
                    aria-label={`Открыть статью: ${title}`}
                    className={`group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) transition-all duration-300 hover:-translate-y-0.5 hover:border-(--accent)/40 hover:shadow-lg hover:shadow-black/5 md:flex-row ${className}`}
                >
                    {/* Изображение */}
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-(--bg-secondary) md:aspect-auto md:min-h-[220px] md:w-[280px]">
                        {renderFeaturedImage()}

                        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/25 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100" />

                        {publishedAt && (
                            <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md">
                                <Calendar size={12} />
                                {formatPublished(publishedAt)}
                            </span>
                        )}
                    </div>

                    {/* Содержимое */}
                    <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
                        {/* Категории */}
                        <div className="mb-3 flex min-h-6 flex-wrap items-center gap-1.5">
                            {sortedCategories.length > 0 ? (
                                <>
                                    {sortedCategories
                                        .slice(0, 3)
                                        .map((category) => (
                                            <button
                                                key={
                                                    category.slug ||
                                                    category.name
                                                }
                                                type="button"
                                                onClick={handleCategoryClick(
                                                    category.slug,
                                                )}
                                                className="relative z-10 max-w-full truncate rounded-full border border-(--accent)/20 bg-(--accent-dim) px-2.5 py-1 text-[10px] font-semibold tracking-wide text-(--accent) transition-colors hover:border-(--accent) hover:bg-(--accent) hover:text-white"
                                            >
                                                {category.name}
                                            </button>
                                        ))}

                                    {sortedCategories.length > 3 && (
                                        <span className="text-[10px] font-medium text-(--text-muted)">
                                            +{sortedCategories.length - 3}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <span className="rounded-full border border-(--border) bg-(--bg-secondary) px-2.5 py-1 text-[10px] font-medium text-(--text-muted)">
                                    Без категории
                                </span>
                            )}
                        </div>

                        {/* Заголовок */}
                        <h2 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight text-(--text-primary) transition-colors duration-200 group-hover:text-(--accent)">
                            {title}
                        </h2>

                        {/* Описание */}
                        <p className="mt-2.5 line-clamp-3 text-[13px] leading-[1.7] text-(--text-muted)">
                            {excerpt || "Без описания"}
                        </p>

                        {/* Нижняя часть */}
                        <div className="mt-auto pt-5">
                            <div className="flex min-w-0 items-center justify-between gap-3 border-t border-(--border) pt-4">
                                <div className="min-w-0 flex-1 overflow-hidden">
                                    {renderAuthors()}
                                </div>

                                <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-(--text-muted)">
                                    <Clock
                                        size={13}
                                        className="text-(--accent)"
                                    />
                                    {getReadingTime()} мин
                                </span>
                            </div>

                            <div className="mt-4 flex items-center justify-between">
                                <span className="text-xs font-semibold text-(--text-secondary) transition-colors group-hover:text-(--accent)">
                                    Читать статью
                                </span>

                                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-(--border) text-(--text-muted) transition-all duration-300 group-hover:border-(--accent) group-hover:bg-(--accent) group-hover:text-white">
                                    <ArrowUpRight size={15} />
                                </span>
                            </div>
                        </div>
                    </div>
                </article>

                {authorPickerOpen && (
                    <AuthorPicker
                        authors={authors}
                        onClose={closeAuthorPicker}
                        onSelect={openAuthor}
                    />
                )}
            </>
        );
    }

    // ============================================================
    // TILES
    // ============================================================

    if (effectiveVariant === "tiles") {
        return (
            <>
                <article
                    role="link"
                    tabIndex={0}
                    onClick={openPost}
                    onKeyDown={handleKeyDown}
                    aria-label={`Открыть статью: ${title}`}
                    className={`group relative flex h-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) transition-all duration-300 hover:-translate-y-1 hover:border-(--accent)/40 hover:shadow-xl hover:shadow-black/5 ${className}`}
                >
                    {/* Обложка */}
                    <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-(--bg-secondary)">
                        {renderFeaturedImage()}

                        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100" />

                        {publishedAt && (
                            <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md">
                                <Calendar size={12} />
                                {formatPublished(publishedAt)}
                            </span>
                        )}
                    </div>

                    {/* Основная информация */}
                    <div className="flex min-w-0 flex-1 flex-col p-5">
                        {/* Категории */}
                        <div className="mb-3 flex min-h-6 flex-wrap items-center gap-1.5">
                            {sortedCategories.length > 0 ? (
                                <>
                                    {sortedCategories
                                        .slice(0, 3)
                                        .map((category) => (
                                            <button
                                                key={
                                                    category.slug ||
                                                    category.name
                                                }
                                                type="button"
                                                onClick={handleCategoryClick(
                                                    category.slug,
                                                )}
                                                className="relative z-10 max-w-full truncate rounded-full border border-(--accent)/20 bg-(--accent-dim) px-2.5 py-1 text-[10px] font-semibold tracking-wide text-(--accent) transition-colors hover:border-(--accent) hover:bg-(--accent) hover:text-white"
                                            >
                                                {category.name}
                                            </button>
                                        ))}

                                    {sortedCategories.length > 3 && (
                                        <span className="text-[10px] font-medium text-(--text-muted)">
                                            +{sortedCategories.length - 3}
                                        </span>
                                    )}
                                </>
                            ) : (
                                <span className="rounded-full border border-(--border) bg-(--bg-secondary) px-2.5 py-1 text-[10px] font-medium text-(--text-muted)">
                                    Без категории
                                </span>
                            )}
                        </div>

                        {/* Заголовок */}
                        <h2 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight text-(--text-primary) transition-colors duration-200 group-hover:text-(--accent)">
                            {title}
                        </h2>

                        {/* Описание */}
                        <p className="mt-2.5 line-clamp-3 text-[13px] leading-[1.7] text-(--text-muted)">
                            {excerpt || "Без описания"}
                        </p>

                        {/* Нижняя часть карточки */}
                        <div className="mt-auto pt-5">
                            <div className="flex min-w-0 items-center justify-between gap-3 border-t border-(--border) pt-4">
                                <div className="min-w-0 flex-1 overflow-hidden">
                                    {renderAuthors()}
                                </div>

                                <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-(--text-muted)">
                                    <Clock
                                        size={13}
                                        className="text-(--accent)"
                                    />
                                    {getReadingTime()} мин
                                </span>
                            </div>

                            <div className="mt-4 flex items-center justify-between">
                                <span className="text-xs font-semibold text-(--text-secondary) transition-colors group-hover:text-(--accent)">
                                    Читать статью
                                </span>

                                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-(--border) text-(--text-muted) transition-all duration-300 group-hover:border-(--accent) group-hover:bg-(--accent) group-hover:text-white">
                                    <ArrowUpRight size={15} />
                                </span>
                            </div>
                        </div>
                    </div>
                </article>

                {authorPickerOpen && (
                    <AuthorPicker
                        authors={authors}
                        onClose={closeAuthorPicker}
                        onSelect={openAuthor}
                    />
                )}
            </>
        );
    }

    // ============================================================
    // GRID
    // ============================================================

    return (
        <>
            <article
                role="link"
                tabIndex={0}
                onClick={openPost}
                onKeyDown={handleKeyDown}
                aria-label={`Открыть статью: ${title}`}
                className={`group relative flex h-full min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) transition-all duration-300 hover:-translate-y-1 hover:border-(--accent)/40 hover:shadow-xl hover:shadow-black/5 ${className}`}
            >
                {/* Обложка */}
                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-(--bg-secondary)">
                    {renderFeaturedImage()}

                    <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent opacity-60 transition-opacity duration-300 group-hover:opacity-100" />

                    {publishedAt && (
                        <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur-md">
                            <Calendar size={12} />
                            {formatPublished(publishedAt)}
                        </span>
                    )}

                    <span className="absolute bottom-3 right-3 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full border border-white/20 bg-black/35 text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                        <ArrowUpRight size={17} />
                    </span>
                </div>

                {/* Содержимое */}
                <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
                    {/* Категории */}
                    <div className="mb-3 flex min-h-6 flex-wrap items-center gap-1.5">
                        {renderCategories()}
                    </div>

                    {/* Заголовок */}
                    <h2 className="line-clamp-2 min-h-[3.2rem] text-base font-bold leading-snug tracking-tight text-(--text-primary) transition-colors duration-200 group-hover:text-(--accent) sm:text-lg">
                        {title}
                    </h2>

                    {/* Описание */}
                    <p className="mt-2.5 line-clamp-3 min-h-[4.5rem] text-[13px] leading-[1.7] text-(--text-muted)">
                        {excerpt || "Без описания"}
                    </p>

                    {/* Нижняя часть */}
                    <div className="mt-auto pt-4">
                        {renderCardFooter()}
                        {renderReadMore()}
                    </div>
                </div>
            </article>

            {authorPickerOpen && (
                <AuthorPicker
                    authors={authors}
                    onClose={closeAuthorPicker}
                    onSelect={openAuthor}
                />
            )}
        </>
    );
}

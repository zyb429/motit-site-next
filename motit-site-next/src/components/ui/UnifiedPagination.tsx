"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    useState,
    useRef,
    useEffect,
    useId,
    useSyncExternalStore,
    type FormEvent,
    type ReactNode,
    type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
    ChevronLeft,
    ChevronRight,
    MoreHorizontal,
    X,
    ArrowRight,
} from "lucide-react";

type UnifiedPaginationProps = {
    currentPage: number;
    totalPages: number;
    hrefForPage?: (page: number) => string;
    onPageChange?: (page: number) => void;
    disabled?: boolean;
    className?: string;
    totalItems?: number;
    itemsPerPage?: number;
    itemLabel?: string;
};

type PageItem =
    { type: "page"; value: number } | { type: "ellipsis"; id: string };

const MOBILE_QUERY = "(max-width: 640px)";

const subscribeMounted = () => () => {};

const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

const getMobileMediaQuery = () => window.matchMedia(MOBILE_QUERY);

const subscribeMobile = (callback: () => void) => {
    const media = getMobileMediaQuery();

    media.addEventListener("change", callback);

    return () => media.removeEventListener("change", callback);
};

const getMobileSnapshot = () => getMobileMediaQuery().matches;
const getServerMobileSnapshot = () => false;

function getPageItems(currentPage: number, totalPages: number): PageItem[] {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => ({
            type: "page" as const,
            value: index + 1,
        }));
    }

    if (currentPage <= 3) {
        return [
            { type: "page", value: 1 },
            { type: "page", value: 2 },
            { type: "page", value: 3 },
            { type: "page", value: 4 },
            { type: "ellipsis", id: "right" },
            { type: "page", value: totalPages },
        ];
    }

    if (currentPage >= totalPages - 2) {
        return [
            { type: "page", value: 1 },
            { type: "ellipsis", id: "left" },
            { type: "page", value: totalPages - 3 },
            { type: "page", value: totalPages - 2 },
            { type: "page", value: totalPages - 1 },
            { type: "page", value: totalPages },
        ];
    }

    return [
        { type: "page", value: 1 },
        { type: "ellipsis", id: "left" },
        { type: "page", value: currentPage - 1 },
        { type: "page", value: currentPage },
        { type: "page", value: currentPage + 1 },
        { type: "ellipsis", id: "right" },
        { type: "page", value: totalPages },
    ];
}

export function UnifiedPagination({
    currentPage,
    totalPages,
    hrefForPage,
    onPageChange,
    disabled = false,
    className = "",
}: UnifiedPaginationProps) {
    const router = useRouter();
    const inputId = useId();

    const [editing, setEditing] = useState(false);
    const [inputValue, setInputValue] = useState("");
    const [previousCurrentPage, setPreviousCurrentPage] = useState(currentPage);

    const mounted = useSyncExternalStore(
        subscribeMounted,
        getMountedSnapshot,
        getServerMountedSnapshot,
    );

    const compact = useSyncExternalStore(
        subscribeMobile,
        getMobileSnapshot,
        getServerMobileSnapshot,
    );

    const inputRef = useRef<HTMLInputElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLDivElement>(null);

    const safeTotal = Math.max(0, Math.floor(totalPages || 0));
    const page = Math.min(
        Math.max(1, Math.floor(currentPage || 1)),
        Math.max(1, safeTotal),
    );

    const canNavigate = Boolean(hrefForPage || onPageChange);
    const isDisabled = disabled || !canNavigate;

    useEffect(() => {
        if (!editing) return;

        inputRef.current?.focus();
        inputRef.current?.select();

        const handleOutside = (event: PointerEvent) => {
            const target = event.target as Node;

            if (popupRef.current?.contains(target)) return;
            if (triggerRef.current?.contains(target)) return;

            setEditing(false);
            setInputValue("");
        };

        const handleEscape = (event: globalThis.KeyboardEvent) => {
            if (event.key === "Escape") {
                setEditing(false);
                setInputValue("");
            }
        };

        document.addEventListener("pointerdown", handleOutside);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("pointerdown", handleOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [editing]);

    if (currentPage !== previousCurrentPage) {
        setPreviousCurrentPage(currentPage);
        setEditing(false);
        setInputValue("");
    }

    if (safeTotal <= 1) return null;

    const closePopup = () => {
        setEditing(false);
        setInputValue("");
    };

    const navigate = (target: number) => {
        if (
            isDisabled ||
            !Number.isInteger(target) ||
            target < 1 ||
            target > safeTotal
        ) {
            return;
        }

        closePopup();

        if (hrefForPage) {
            router.push(hrefForPage(target), { scroll: false });
        } else {
            onPageChange?.(target);
        }
    };

    const submitInput = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!/^\d+$/.test(inputValue)) return;

        const target = Number(inputValue);

        if (target >= 1 && target <= safeTotal) {
            navigate(target);
        }
    };

    const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Escape") closePopup();
    };

    const controlBase =
        "inline-flex shrink-0 items-center justify-center " +
        "transition-all duration-200 disabled:pointer-events-none " +
        "disabled:opacity-40 focus-visible:outline-none " +
        "focus-visible:ring-2 focus-visible:ring-(--accent) " +
        "focus-visible:ring-offset-2 focus-visible:ring-offset-(--bg-card)";

    const arrowClass =
        `${controlBase} h-9 w-9 rounded-xl border border-(--border) ` +
        "bg-(--bg-card) text-(--text-muted) " +
        "hover:border-(--accent)/40 hover:bg-(--bg-primary) " +
        "hover:text-(--text-primary) active:scale-95 " +
        "sm:h-10 sm:w-10";

    const pageClass =
        `${controlBase} h-9 min-w-9 rounded-xl px-2.5 text-sm ` +
        "font-medium text-(--text-muted) hover:bg-(--bg-primary) " +
        "hover:text-(--text-primary) active:scale-95 sm:h-10 sm:min-w-10";

    const activeClass =
        `${controlBase} relative h-9 min-w-9 rounded-xl px-2.5 ` +
        "bg-(--accent) text-sm font-semibold text-(--bg-primary) " +
        "shadow-md shadow-(--accent)/20 sm:h-10 sm:min-w-10";

    const renderArrow = (target: number, label: string, icon: ReactNode) => {
        const unavailable = isDisabled || target < 1 || target > safeTotal;

        if (unavailable) {
            return (
                <span
                    aria-disabled="true"
                    aria-label={label}
                    className={`${arrowClass} opacity-35`}
                >
                    {icon}
                </span>
            );
        }

        if (hrefForPage) {
            return (
                <Link
                    href={hrefForPage(target)}
                    scroll={false}
                    prefetch
                    aria-label={label}
                    className={arrowClass}
                >
                    {icon}
                </Link>
            );
        }

        return (
            <button
                type="button"
                aria-label={label}
                onClick={() => navigate(target)}
                className={arrowClass}
            >
                {icon}
            </button>
        );
    };

    const renderPage = (value: number) => {
        if (value === page) {
            return (
                <span key={value} aria-current="page" className={activeClass}>
                    {value}
                </span>
            );
        }

        if (hrefForPage) {
            return (
                <Link
                    key={value}
                    href={hrefForPage(value)}
                    scroll={false}
                    prefetch
                    aria-label={`Страница ${value}`}
                    className={pageClass}
                >
                    {value}
                </Link>
            );
        }

        return (
            <button
                key={value}
                type="button"
                disabled={isDisabled}
                onClick={() => navigate(value)}
                aria-label={`Страница ${value}`}
                className={pageClass}
            >
                {value}
            </button>
        );
    };

    const renderEllipsis = (item: Extract<PageItem, { type: "ellipsis" }>) => (
        <button
            key={item.id}
            type="button"
            disabled={isDisabled}
            onClick={() => {
                setInputValue("");
                setEditing((value) => !value);
            }}
            aria-label="Ввести номер страницы"
            aria-haspopup="dialog"
            aria-expanded={editing}
            className={
                `${controlBase} h-9 w-8 shrink-0 rounded-xl ` +
                "text-(--text-muted) hover:bg-(--bg-primary) " +
                "hover:text-(--text-primary) sm:h-10 sm:w-9"
            }
        >
            <MoreHorizontal className="h-5 w-5" />
        </button>
    );

    const items = getPageItems(page, safeTotal);

    const visibleItems = compact
        ? safeTotal <= 4
            ? items
            : [
                  { type: "page" as const, value: 1 },
                  ...(page > 2
                      ? [{ type: "ellipsis" as const, id: "mobile-left" }]
                      : []),
                  ...(page !== 1 && page !== safeTotal
                      ? [{ type: "page" as const, value: page }]
                      : []),
                  ...(page < safeTotal - 1
                      ? [{ type: "ellipsis" as const, id: "mobile-right" }]
                      : []),
                  { type: "page" as const, value: safeTotal },
              ]
        : items;

    return (
        <nav
            aria-label="Пагинация"
            className={`flex w-full min-w-0 justify-center ${className}`}
        >
            <div className="flex w-full min-w-0 flex-col items-center gap-3">
                <div className="flex max-w-full items-center justify-center gap-1 rounded-2xl border border-(--border) bg-(--bg-card) p-1 shadow-sm sm:gap-1.5 sm:p-1.5">
                    {renderArrow(
                        page - 1,
                        "Предыдущая страница",
                        <ChevronLeft className="h-[18px] w-[18px]" />,
                    )}

                    <div
                        ref={triggerRef}
                        className="flex min-w-0 items-center justify-center gap-0.5 sm:gap-1"
                    >
                        {visibleItems.map((item) =>
                            item.type === "page"
                                ? renderPage(item.value)
                                : renderEllipsis(item),
                        )}
                    </div>

                    {renderArrow(
                        page + 1,
                        "Следующая страница",
                        <ChevronRight className="h-[18px] w-[18px]" />,
                    )}
                </div>
            </div>

            {editing &&
                mounted &&
                createPortal(
                    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/25 px-3 py-4 backdrop-blur-sm">
                        <div
                            ref={popupRef}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby={`${inputId}-title`}
                            className="w-full max-w-[360px] rounded-3xl border border-(--border) bg-(--bg-card) p-5 shadow-2xl shadow-black/20"
                        >
                            <div className="mb-5 flex items-center justify-between gap-3">
                                <div>
                                    <h3
                                        id={`${inputId}-title`}
                                        className="text-base font-semibold text-(--text-primary)"
                                    >
                                        Быстрый переход
                                    </h3>
                                    <p className="mt-1 text-xs text-(--text-muted)">
                                        Введите номер страницы от 1 до{" "}
                                        {safeTotal}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closePopup}
                                    aria-label="Закрыть"
                                    className="flex h-9 w-9 items-center justify-center rounded-xl text-(--text-muted) transition-colors hover:bg-(--bg-primary) hover:text-(--text-primary)"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <form onSubmit={submitInput}>
                                <label
                                    htmlFor={inputId}
                                    className="mb-2 block text-xs font-medium text-(--text-muted)"
                                >
                                    Номер страницы
                                </label>

                                <div className="flex items-center gap-2">
                                    <input
                                        ref={inputRef}
                                        id={inputId}
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        max={safeTotal}
                                        step={1}
                                        value={inputValue}
                                        disabled={disabled}
                                        onChange={(event) =>
                                            setInputValue(event.target.value)
                                        }
                                        onKeyDown={handleInputKeyDown}
                                        placeholder={`1 — ${safeTotal}`}
                                        className="h-12 min-w-0 flex-1 rounded-xl border border-(--border) bg-(--bg-primary) px-4 text-sm text-(--text-primary) outline-none transition-colors placeholder:text-(--text-muted) focus:border-(--accent)"
                                    />

                                    <button
                                        type="submit"
                                        disabled={
                                            disabled ||
                                            !/^\d+$/.test(inputValue) ||
                                            Number(inputValue) < 1 ||
                                            Number(inputValue) > safeTotal
                                        }
                                        aria-label="Перейти"
                                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-(--accent) text-(--bg-primary) transition-all hover:opacity-90 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
                                    >
                                        <ArrowRight className="h-5 w-5" />
                                    </button>
                                </div>

                                <p className="mt-3 text-[11px] text-(--text-muted)">
                                    Enter — перейти, Esc — закрыть.
                                </p>
                            </form>
                        </div>
                    </div>,
                    document.body,
                )}
        </nav>
    );
}

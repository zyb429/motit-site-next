"use client";

import {
    useState,
    useRef,
    useEffect,
    useLayoutEffect,
    useCallback,
    useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
    History,
    ArrowRight,
    User2,
    ChevronDown,
    X,
    Clock,
    CalendarClock,
} from "lucide-react";

import { StatusBadge } from "./StatusBadge";

import {
    timeAgo,
    shortUser,
    type LastStatusChange,
    type StatusHistoryEntry,
} from "@/lib/tickets/status-history-types";

type Position = {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    ready: boolean;
};

const INITIAL_POSITION: Position = {
    top: 0,
    left: 0,
    width: 400,
    maxHeight: 480,
    ready: false,
};

const VIEWPORT_PADDING = 16;
const POPOVER_GAP = 12;
const PREFERRED_WIDTH = 400;
const PREFERRED_HEIGHT = 480;

const subscribeMounted = () => () => {};
const getMountedSnapshot = () => true;
const getServerSnapshot = () => false;

function isMobileViewport() {
    return window.matchMedia("(max-width: 639px)").matches;
}

export function LastStatusChangeBlock({
    change,
    history,
    hideAuthor = false,
    className = "",
}: {
    change: LastStatusChange | null;
    history?: StatusHistoryEntry[];
    hideAuthor?: boolean;
    className?: string;
}) {
    const [open, setOpen] = useState(false);

    const mounted = useSyncExternalStore(
        subscribeMounted,
        getMountedSnapshot,
        getServerSnapshot,
    );

    const [position, setPosition] =
        useState<Position>(INITIAL_POSITION);

    const buttonRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const animationFrameRef = useRef<number | null>(null);

    const historyItems = history ?? [];
    const hasHistory = historyItems.length > 1;

    const calculatePosition = useCallback(() => {
        const button = buttonRef.current;

        if (!button || isMobileViewport()) {
            return;
        }

        const rect = button.getBoundingClientRect();

        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        if (
            rect.bottom <= 0 ||
            rect.top >= viewportHeight ||
            rect.right <= 0 ||
            rect.left >= viewportWidth
        ) {
            setOpen(false);
            return;
        }

        const availableHeight =
            viewportHeight - VIEWPORT_PADDING * 2;

        const maxHeight = Math.min(
            PREFERRED_HEIGHT,
            availableHeight,
        );

        const availableRight =
            viewportWidth -
            rect.right -
            POPOVER_GAP -
            VIEWPORT_PADDING;

        const availableLeft =
            rect.left -
            POPOVER_GAP -
            VIEWPORT_PADDING;

        const showRight =
            availableRight >= PREFERRED_WIDTH ||
            availableRight >= availableLeft;

        const availableWidth = showRight
            ? availableRight
            : availableLeft;

        const width = Math.max(
            220,
            Math.min(
                PREFERRED_WIDTH,
                availableWidth,
                viewportWidth - VIEWPORT_PADDING * 2,
            ),
        );

        const rawLeft = showRight
            ? rect.right + POPOVER_GAP
            : rect.left - POPOVER_GAP - width;

        const left = Math.max(
            VIEWPORT_PADDING,
            Math.min(
                rawLeft,
                viewportWidth - VIEWPORT_PADDING - width,
            ),
        );

        const rawTop =
            rect.top + rect.height / 2 - maxHeight / 2;

        const top = Math.max(
            VIEWPORT_PADDING,
            Math.min(
                rawTop,
                viewportHeight - VIEWPORT_PADDING - maxHeight,
            ),
        );

        setPosition({
            top,
            left,
            width,
            maxHeight,
            ready: true,
        });
    }, []);

    const schedulePositionUpdate = useCallback(() => {
        if (animationFrameRef.current !== null) {
            cancelAnimationFrame(animationFrameRef.current);
        }

        animationFrameRef.current = requestAnimationFrame(() => {
            animationFrameRef.current = null;
            calculatePosition();
        });
    }, [calculatePosition]);

    const openHistory = () => {
        if (!hasHistory) return;

        if (!isMobileViewport()) {
            calculatePosition();
        }

        setOpen(true);
    };

    const closeHistory = useCallback(() => {
        setOpen(false);
        setPosition(INITIAL_POSITION);
    }, []);

    // Пересчёт координат до отрисовки открытого popover.
    useLayoutEffect(() => {
        if (!open || !mounted || isMobileViewport()) return;

        calculatePosition();
    }, [open, mounted, calculatePosition]);

    // Отслеживание прокрутки и размеров элементов.
    useEffect(() => {
        if (!open || !mounted || isMobileViewport()) return;

        const button = buttonRef.current;
        const popover = popoverRef.current;

        if (!button) return;

        const handleScroll = (event: Event) => {
            const target = event.target;

            if (
                target instanceof Node &&
                popover?.contains(target)
            ) {
                return;
            }

            schedulePositionUpdate();
        };

        const handleResize = () => {
            if (isMobileViewport()) {
                closeHistory();
                return;
            }

            schedulePositionUpdate();
        };

        const observer = new ResizeObserver(() => {
            schedulePositionUpdate();
        });

        observer.observe(button);

        if (popover) {
            observer.observe(popover);
        }

        window.addEventListener("scroll", handleScroll, true);
        window.addEventListener("resize", handleResize);

        window.visualViewport?.addEventListener(
            "resize",
            handleResize,
        );

        schedulePositionUpdate();

        return () => {
            observer.disconnect();

            window.removeEventListener(
                "scroll",
                handleScroll,
                true,
            );

            window.removeEventListener(
                "resize",
                handleResize,
            );

            window.visualViewport?.removeEventListener(
                "resize",
                handleResize,
            );

            if (animationFrameRef.current !== null) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }
        };
    }, [
        open,
        mounted,
        schedulePositionUpdate,
        closeHistory,
    ]);

    // Закрытие по клику вне панели и клавише Escape.
    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (isMobileViewport()) return;

            const target = event.target;

            if (!(target instanceof Node)) return;

            if (
                buttonRef.current?.contains(target) ||
                popoverRef.current?.contains(target)
            ) {
                return;
            }

            closeHistory();
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeHistory();
            }
        };

        document.addEventListener(
            "pointerdown",
            handlePointerDown,
            true,
        );

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener(
                "pointerdown",
                handlePointerDown,
                true,
            );

            document.removeEventListener(
                "keydown",
                handleKeyDown,
            );
        };
    }, [open, closeHistory]);

    // Блокировка прокрутки мобильной страницы.
    useEffect(() => {
        if (!open || !isMobileViewport()) return;

        const previousOverflow = document.body.style.overflow;
        const previousPaddingRight =
            document.body.style.paddingRight;

        const scrollbarWidth =
            window.innerWidth -
            document.documentElement.clientWidth;

        document.body.style.overflow = "hidden";

        if (scrollbarWidth > 0) {
            document.body.style.paddingRight =
                `${scrollbarWidth}px`;
        }

        return () => {
            document.body.style.overflow = previousOverflow;
            document.body.style.paddingRight =
                previousPaddingRight;
        };
    }, [open]);

    if (!change?.status) return null;

    const historyCountLabel =
        historyItems.length % 10 === 1 &&
        historyItems.length % 100 !== 11
            ? "запись"
            : historyItems.length % 10 >= 2 &&
                historyItems.length % 10 <= 4 &&
                (historyItems.length % 100 < 12 ||
                    historyItems.length % 100 > 14)
              ? "записи"
              : "записей";

    const historyContent = (
        <ul className="relative space-y-0">
            {historyItems.map((item, index) => {
                const isLatest = index === 0;
                const isLast = index === historyItems.length - 1;

                return (
                    <li
                        key={`${item.changed_at ?? "entry"}-${index}`}
                        className="relative flex gap-3 pb-5 last:pb-0 sm:gap-4"
                    >
                        <div className="relative flex w-5 shrink-0 justify-center">
                            {!isLast && (
                                <div className="absolute bottom-0 top-4 w-px bg-(--border)" />
                            )}

                            <div
                                className={`relative z-10 mt-1 size-2.5 shrink-0 rounded-full ring-4 ${
                                    isLatest
                                        ? "bg-(--accent) ring-(--accent-dim)"
                                        : "bg-(--text-muted)/50 ring-(--bg-secondary)"
                                }`}
                            />
                        </div>

                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                                {item.old_status?.code && (
                                    <>
                                        <StatusBadge
                                            code={item.old_status.code}
                                        />

                                        <ArrowRight
                                            size={13}
                                            className="shrink-0 text-(--text-muted)"
                                        />
                                    </>
                                )}

                                {item.status?.code && (
                                    <StatusBadge
                                        code={item.status.code}
                                    />
                                )}

                                {isLatest && (
                                    <span className="ml-1 rounded-md bg-(--accent-dim) px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-(--accent)">
                                        Последнее
                                    </span>
                                )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-(--text-muted)">
                                {!hideAuthor && item.changed_by && (
                                    <span className="inline-flex min-w-0 items-center gap-1.5">
                                        <User2
                                            size={12}
                                            className="shrink-0"
                                        />

                                        <span className="truncate font-medium text-(--text-primary)">
                                            {shortUser(item.changed_by)}
                                        </span>
                                    </span>
                                )}

                                {item.changed_at && (
                                    <span
                                        className="inline-flex items-center gap-1.5"
                                        title={new Date(
                                            item.changed_at,
                                        ).toLocaleString("ru-RU")}
                                    >
                                        <Clock
                                            size={12}
                                            className="shrink-0"
                                        />

                                        {timeAgo(item.changed_at)}
                                    </span>
                                )}
                            </div>

                            {item.comment && (
                                <div className="mt-2.5 rounded-lg border border-(--border) bg-(--bg-secondary)/60 px-3 py-2.5 text-xs leading-relaxed text-(--text-secondary) [overflow-wrap:anywhere]">
                                    {item.comment}
                                </div>
                            )}
                        </div>
                    </li>
                );
            })}
        </ul>
    );

    return (
        <div className={`relative min-w-0 ${className}`}>
            <button
                ref={buttonRef}
                type="button"
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();

                    if (open) {
                        closeHistory();
                    } else {
                        openHistory();
                    }
                }}
                className={`group inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-1.5 text-left text-xs transition-colors sm:text-sm ${
                    hasHistory
                        ? "cursor-pointer text-(--text-muted) hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                        : "cursor-default text-(--text-muted)"
                }`}
            >
                <History
                    size={14}
                    className="shrink-0 transition-colors group-hover:text-(--accent)"
                />

                <span className="font-medium">Статус:</span>

                {change.old_status?.code && (
                    <>
                        <StatusBadge
                            code={change.old_status.code}
                        />

                        <ArrowRight
                            size={12}
                            className="shrink-0 text-(--text-muted)"
                        />
                    </>
                )}

                <StatusBadge
                    code={change.status.code ?? undefined}
                />

                {!hideAuthor && change.changed_by && (
                    <>
                        <span className="hidden text-(--text-muted) sm:inline">
                            ·
                        </span>

                        <span className="hidden font-medium text-(--text-primary) sm:inline">
                            {shortUser(change.changed_by)}
                        </span>
                    </>
                )}

                {change.changed_at && (
                    <span className="hidden text-(--text-muted) sm:inline">
                        · {timeAgo(change.changed_at)}
                    </span>
                )}

                {hasHistory && (
                    <ChevronDown
                        size={14}
                        className={`shrink-0 transition-transform duration-200 ${
                            open
                                ? "rotate-180 text-(--accent)"
                                : "group-hover:text-(--accent)"
                        }`}
                    />
                )}
            </button>

            {hasHistory && open && mounted && (
                <>
                    {/* Desktop popover */}
                    {!isMobileViewport() &&
                        createPortal(
                            <div
                                ref={popoverRef}
                                role="dialog"
                                aria-label="История статусов"
                                className={`fixed z-[9999] hidden flex-col overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) shadow-2xl shadow-black/15 transition-[opacity,transform] duration-150 sm:flex ${
                                    position.ready
                                        ? "translate-y-0 opacity-100"
                                        : "pointer-events-none translate-y-1 opacity-0"
                                }`}
                                style={{
                                    top: position.top,
                                    left: position.left,
                                    width: position.width,
                                    maxHeight: position.maxHeight,
                                    visibility: position.ready
                                        ? "visible"
                                        : "hidden",
                                }}
                                onClick={(event) =>
                                    event.stopPropagation()
                                }
                            >
                                <div className="flex shrink-0 items-center gap-3 border-b border-(--border) bg-(--bg-secondary)/50 px-4 py-3.5">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                                        <History
                                            size={19}
                                            className="text-(--accent)"
                                        />
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <h3 className="text-sm font-semibold text-(--text-primary)">
                                            История статусов
                                        </h3>

                                        <p className="mt-0.5 text-xs text-(--text-muted)">
                                            {historyItems.length}{" "}
                                            {historyCountLabel}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={closeHistory}
                                        aria-label="Закрыть историю"
                                        className="flex size-8 shrink-0 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--bg-card-hover) hover:text-(--text-primary)"
                                    >
                                        <X size={17} />
                                    </button>
                                </div>

                                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
                                    {historyContent}
                                </div>

                                <div className="flex shrink-0 items-center gap-2 border-t border-(--border) px-4 py-2.5">
                                    <CalendarClock
                                        size={13}
                                        className="text-(--text-muted)"
                                    />

                                    <span className="text-[11px] text-(--text-muted)">
                                        Хронология изменений обращения
                                    </span>
                                </div>
                            </div>,
                            document.body,
                        )}

                    {/* Mobile modal */}
                    {isMobileViewport() &&
                        createPortal(
                            <div
                                className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
                                role="presentation"
                            >
                                <button
                                    type="button"
                                    aria-label="Закрыть историю"
                                    className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                                    onClick={closeHistory}
                                />

                                <div
                                    ref={popoverRef}
                                    role="dialog"
                                    aria-modal="true"
                                    aria-label="История статусов"
                                    className="relative flex max-h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) shadow-2xl animate-in fade-in zoom-in-95 duration-150"
                                >
                                    <div className="flex shrink-0 items-center gap-3 border-b border-(--border) px-4 py-3.5">
                                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                                            <History
                                                size={19}
                                                className="text-(--accent)"
                                            />
                                        </div>

                                        <div className="min-w-0 flex-1">
                                            <h3 className="text-base font-semibold text-(--text-primary)">
                                                История статусов
                                            </h3>

                                            <p className="mt-0.5 text-xs text-(--text-muted)">
                                                {historyItems.length}{" "}
                                                {historyCountLabel}
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={closeHistory}
                                            aria-label="Закрыть"
                                            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                        >
                                            <X size={19} />
                                        </button>
                                    </div>

                                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
                                        {historyContent}
                                    </div>

                                    <div className="flex shrink-0 items-center gap-2 border-t border-(--border) px-4 py-3">
                                        <CalendarClock
                                            size={14}
                                            className="text-(--text-muted)"
                                        />

                                        <span className="text-xs text-(--text-muted)">
                                            Хронология изменений обращения
                                        </span>
                                    </div>
                                </div>
                            </div>,
                            document.body,
                        )}
                </>
            )}
        </div>
    );
}

"use client";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    useCallback,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, BellRing, CheckCheck, MessageCircle, X } from "lucide-react";
import {
    requestNotificationPermission,
    subscribeNotifications,
    type ChatNotificationMessage,
} from "@/lib/notifications/notification-stream";

type Announcement = {
    id: number;
    title: string;
    message: string;
    audience: string;
    created_at: string;
    link_url?: string | null;
    created_by?: {
        username?: string | null;
        full_name?: string | null;
    } | null;
};

type ChatMessage = ChatNotificationMessage;

const READ_KEY = "motit:readAnnouncementIds";

// =====================================================
// FIX: SSR-safe чтение localStorage через useSyncExternalStore.
// Кэш по сырой строке — иначе getSnapshot возвращает новый
// массив на каждый вызов и React уходит в бесконечный цикл.
// =====================================================

const EMPTY_IDS: number[] = [];
const getServerSnapshot = () => EMPTY_IDS;

let lastRaw: string | null | undefined;
let lastParsed: number[] = EMPTY_IDS;

function getClientSnapshot(): number[] {
    try {
        const raw = localStorage.getItem(READ_KEY);

        if (raw === lastRaw) return lastParsed;

        lastRaw = raw;

        const parsed = raw ? JSON.parse(raw) : [];
        lastParsed = Array.isArray(parsed)
            ? parsed.filter((id): id is number => typeof id === "number")
            : EMPTY_IDS;

        return lastParsed;
    } catch {
        lastRaw = undefined;
        lastParsed = EMPTY_IDS;
        return EMPTY_IDS;
    }
}

function useReadIds(): [number[], (next: number[]) => void] {
    const [override, setOverride] = useState<number[] | null>(null);

    const stored = useSyncExternalStore<number[]>(
        (callback) => {
            const handleStorage = (event: StorageEvent) => {
                if (event.key === READ_KEY) {
                    lastRaw = undefined;
                    callback();
                }
            };
            window.addEventListener("storage", handleStorage);
            return () => window.removeEventListener("storage", handleStorage);
        },
        getClientSnapshot,
        getServerSnapshot,
    );

    const value = override ?? stored;

    const setValue = useCallback((next: number[]) => {
        setOverride(next);
        try {
            localStorage.setItem(READ_KEY, JSON.stringify(next));
        } catch {
            // localStorage может быть недоступен.
        }
    }, []);

    return [value, setValue];
}

export function NotificationBell() {
    const pathname = usePathname();

    const [open, setOpen] = useState(false);
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [messages, setMessages] = useState<ChatMessage[]>([]);

    // FIX: readIds через useSyncExternalStore вместо useState + useEffect
    const [readIds, setReadIds] = useReadIds();

    const [position, setPosition] = useState({ left: 16, top: 72 });
    const [mounted, setMounted] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

    const buttonRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const lastPayloadRef = useRef<string>("");

    const chatBasePath = pathname.startsWith("/admin")
        ? "/admin/chat"
        : "/cabinet/chat";

    // FIX: SSR-guard для createPortal — канонический паттерн.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR hydration guard для createPortal
        setMounted(true);
    }, []);

    // Подписка на уведомления (внешняя система — EventSource/WebSocket)
    useEffect(() => {
        return subscribeNotifications((data) => {
            const announcementsList = (data.announcements ??
                []) as Announcement[];
            const messagesList = data.messages ?? [];
            const payload = `${JSON.stringify(announcementsList)}|${JSON.stringify(messagesList)}`;

            if (lastPayloadRef.current === payload) return;

            lastPayloadRef.current = payload;
            setAnnouncements(announcementsList);
            setMessages(messagesList);
        });
    }, []);

    // Закрытие по клику вне панели и Escape.
    useEffect(() => {
        if (!open) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (
                buttonRef.current?.contains(event.target as Node) ||
                panelRef.current?.contains(event.target as Node)
            ) {
                return;
            }

            setOpen(false);
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [open]);

    // Блокировка прокрутки страницы на мобильных устройствах.
    useEffect(() => {
        if (!open || !isMobile) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open, isMobile]);

    // Адаптивное позиционирование.
    useEffect(() => {
        if (!open || !buttonRef.current) return;

        const updatePosition = () => {
            const rect = buttonRef.current?.getBoundingClientRect();

            if (!rect) return;

            const mobile = window.innerWidth < 640;
            setIsMobile(mobile);

            if (mobile) return;

            const margin = 12;
            const panelWidth = 380;

            let left = rect.right + 10;

            if (left + panelWidth > window.innerWidth - margin) {
                left = Math.max(
                    margin,
                    window.innerWidth - panelWidth - margin,
                );
            }

            const panelHeight = panelRef.current?.offsetHeight ?? 560;

            const top = Math.max(
                margin,
                Math.min(
                    rect.bottom + 10,
                    window.innerHeight - panelHeight - margin,
                ),
            );

            setPosition({ left, top });
        };

        updatePosition();

        const resizeObserver = new ResizeObserver(updatePosition);

        if (panelRef.current) {
            resizeObserver.observe(panelRef.current);
        }

        window.addEventListener("resize", updatePosition);
        window.addEventListener("scroll", updatePosition, true);

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", updatePosition);
            window.removeEventListener("scroll", updatePosition, true);
        };
    }, [open]);

    const unreadAnnouncements = useMemo(
        () => announcements.filter((item) => !readIds.includes(item.id)),
        [announcements, readIds],
    );

    const unreadCount = unreadAnnouncements.length + messages.length;

    const markAllRead = () => {
        setReadIds(
            Array.from(
                new Set([...readIds, ...announcements.map((item) => item.id)]),
            ),
        );
    };

    const markRead = (id: number) => {
        if (readIds.includes(id)) return;
        setReadIds([...readIds, id]);
    };

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={() => {
                    requestNotificationPermission();
                    setOpen((value) => !value);
                }}
                aria-label="Оповещения"
                aria-expanded={open}
                title="Оповещения"
                className="relative flex h-9 w-9 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--accent-dim) hover:text-(--accent)"
            >
                {unreadCount > 0 ? <BellRing size={18} /> : <Bell size={18} />}

                {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                )}
            </button>

            {open &&
                mounted &&
                createPortal(
                    <>
                        {/* Мобильное затемнение */}
                        {isMobile && (
                            <button
                                type="button"
                                aria-label="Закрыть уведомления"
                                onClick={() => setOpen(false)}
                                className="fixed inset-0 z-[9998] bg-black/60"
                            />
                        )}

                        {/* Панель уведомлений */}
                        <div
                            ref={panelRef}
                            style={
                                isMobile
                                    ? undefined
                                    : {
                                          left: `${position.left}px`,
                                          top: `${position.top}px`,
                                          width: "min(380px, calc(100vw - 24px))",
                                      }
                            }
                            className={
                                isMobile
                                    ? `
                    fixed inset-x-0 bottom-0 z-[9999]
                    flex w-full flex-col
                    max-h-[92dvh]
                    overflow-hidden
                    rounded-t-2xl
                    border border-(--border)
                    bg-(--bg-card)
                    shadow-2xl
                    animate-in slide-in-from-bottom duration-200
                    pb-[env(safe-area-inset-bottom)]
                  `
                                    : `
                    fixed z-[9999]
                    flex flex-col
                    max-h-[min(70vh,560px)]
                    overflow-hidden
                    rounded-xl
                    border border-(--border)
                    bg-(--bg-card)
                    shadow-2xl
                    animate-in fade-in-0 zoom-in-95 duration-150
                  `
                            }
                        >
                            {/* Заголовок */}
                            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-4">
                                <div className="flex min-w-0 items-center gap-2">
                                    <Bell
                                        size={17}
                                        className="shrink-0 text-(--accent)"
                                    />

                                    <div className="min-w-0">
                                        <h2 className="text-sm font-semibold text-(--text-primary)">
                                            Оповещения
                                        </h2>

                                        {unreadCount > 0 && (
                                            <p className="mt-0.5 text-xs text-(--text-muted)">
                                                {unreadCount} новых
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex shrink-0 items-center gap-1">
                                    {unreadAnnouncements.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={markAllRead}
                                            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-(--text-secondary) transition-colors hover:bg-(--accent-dim) hover:text-(--accent)"
                                        >
                                            <CheckCheck size={14} />
                                            <span className="hidden sm:inline">
                                                Прочитать всё
                                            </span>
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => setOpen(false)}
                                        disabled={false}
                                        aria-label="Закрыть"
                                        className="shrink-0 rounded-lg p-2 text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Прокручиваемое содержимое */}
                            <div className="min-h-0 flex-1 space-y-0 overflow-y-auto overscroll-contain px-0 py-0 [scrollbar-width:thin]">
                                {announcements.length === 0 &&
                                    messages.length === 0 && (
                                        <div className="px-4 py-10 text-center">
                                            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-(--accent-dim)">
                                                <Bell
                                                    size={18}
                                                    className="text-(--accent)"
                                                />
                                            </div>

                                            <p className="text-sm font-medium text-(--text-primary)">
                                                Оповещений пока нет
                                            </p>

                                            <p className="mt-1 text-xs text-(--text-muted)">
                                                Новые объявления и сообщения
                                                появятся здесь автоматически.
                                            </p>
                                        </div>
                                    )}

                                {/* Сообщения чатов */}
                                {messages.map((message) => (
                                    <Link
                                        key={message.id}
                                        href={`${chatBasePath}/${message.chat.uuid}`}
                                        onClick={() => setOpen(false)}
                                        className="block border-b border-(--border) bg-blue-500/5 px-4 py-3 transition-colors hover:bg-blue-500/10"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />

                                                    <h3 className="truncate text-sm font-semibold text-(--text-primary)">
                                                        {message.user
                                                            ?.full_name ||
                                                            message.user
                                                                ?.username ||
                                                            "Новое сообщение"}
                                                    </h3>
                                                </div>

                                                <p className="mt-1 line-clamp-3 text-sm text-(--text-secondary)">
                                                    {message.content}
                                                </p>

                                                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-(--text-muted)">
                                                    <span>
                                                        {new Date(
                                                            message.created_at,
                                                        ).toLocaleString(
                                                            "ru-RU",
                                                            {
                                                                day: "2-digit",
                                                                month: "short",
                                                                hour: "2-digit",
                                                                minute: "2-digit",
                                                            },
                                                        )}
                                                    </span>

                                                    <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-blue-500">
                                                        {message.chat.kind ===
                                                        "direct"
                                                            ? "Личное сообщение"
                                                            : message.chat
                                                                  .name ||
                                                              "Чат"}
                                                    </span>
                                                </div>
                                            </div>

                                            <span className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs text-(--text-secondary)">
                                                <MessageCircle size={14} />
                                                Открыть
                                            </span>
                                        </div>
                                    </Link>
                                ))}

                                {/* Объявления */}
                                {announcements.map((item) => {
                                    const isUnread = !readIds.includes(item.id);
                                    const createdAt = new Date(item.created_at);
                                    const href = item.link_url || null;

                                    const content = (
                                        <div
                                            className={`border-b border-(--border) px-4 py-3 transition-colors ${
                                                isUnread
                                                    ? "bg-(--accent-dim)/50"
                                                    : ""
                                            } ${href ? "hover:bg-(--bg-secondary)" : ""}`}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        {isUnread && (
                                                            <span className="h-2 w-2 shrink-0 rounded-full bg-(--accent)" />
                                                        )}

                                                        <h3 className="truncate text-sm font-semibold text-(--text-primary)">
                                                            {item.title}
                                                        </h3>
                                                    </div>

                                                    <p className="mt-1 line-clamp-3 text-sm text-(--text-secondary)">
                                                        {item.message}
                                                    </p>

                                                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-(--text-muted)">
                                                        <span>
                                                            {createdAt.toLocaleString(
                                                                "ru-RU",
                                                                {
                                                                    day: "2-digit",
                                                                    month: "short",
                                                                    hour: "2-digit",
                                                                    minute: "2-digit",
                                                                },
                                                            )}
                                                        </span>

                                                        <span className="rounded-full bg-(--accent-dim) px-2 py-0.5 text-(--accent)">
                                                            {item.audience ===
                                                            "all"
                                                                ? "Для всех"
                                                                : item.audience ===
                                                                    "admin"
                                                                  ? "Админам"
                                                                  : item.audience ===
                                                                      "worker"
                                                                    ? "Сотрудникам"
                                                                    : item.audience ===
                                                                        "client"
                                                                      ? "Клиентам"
                                                                      : "Статистика"}
                                                        </span>
                                                    </div>
                                                </div>

                                                {isUnread && (
                                                    <button
                                                        type="button"
                                                        onClick={(event) => {
                                                            event.preventDefault();
                                                            event.stopPropagation();
                                                            markRead(item.id);
                                                        }}
                                                        title="Отметить прочитанным"
                                                        aria-label="Отметить прочитанным"
                                                        className="shrink-0 rounded-md p-1.5 text-(--text-muted) transition-colors hover:bg-(--accent-dim) hover:text-(--accent)"
                                                    >
                                                        <CheckCheck size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );

                                    return href ? (
                                        <Link
                                            key={item.id}
                                            href={href}
                                            onClick={() => {
                                                markRead(item.id);
                                                setOpen(false);
                                            }}
                                            className="block"
                                        >
                                            {content}
                                        </Link>
                                    ) : (
                                        <div key={item.id}>{content}</div>
                                    );
                                })}
                            </div>

                            {/* Нижняя закреплённая область */}
                            <div className="shrink-0 border-t border-(--border) bg-(--bg-card) px-4 py-3 text-center text-[11px] text-(--text-muted)">
                                Обновляется в реальном времени
                            </div>
                        </div>
                    </>,
                    document.body,
                )}
        </>
    );
}

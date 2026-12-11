"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

export function NotificationBell() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [readIds, setReadIds] = useState<number[]>([]);
  const [position, setPosition] = useState({ left: 16, top: 72 });
  const [mounted, setMounted] = useState(false);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastPayloadRef = useRef<string>("");

  const chatBasePath = pathname.startsWith("/admin") ? "/admin/chat" : "/cabinet/chat";

  useEffect(() => {
    setMounted(true); /* eslint-disable-line react-hooks/set-state-in-effect -- намеренная синхронизация состояния */
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(READ_KEY);
      const parsed = raw ? JSON.parse(raw) : [];

      setReadIds(Array.isArray(parsed) ? parsed : []); /* eslint-disable-line react-hooks/set-state-in-effect -- намеренная синхронизация состояния */
    } catch {
      setReadIds([]);
    }
  }, []);

  useEffect(() => {
    return subscribeNotifications((data) => {
      const announcementsList = (data.announcements ?? []) as Announcement[];
      const messagesList = data.messages ?? [];
      const payload = `${JSON.stringify(announcementsList)}|${JSON.stringify(messagesList)}`;

      if (lastPayloadRef.current === payload) return;

      lastPayloadRef.current = payload;
      setAnnouncements(announcementsList);
      setMessages(messagesList);
    });
  }, []);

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

  useEffect(() => {
    if (!open || !buttonRef.current) return;

    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();

      if (!rect) return;

      const margin = 12;
      const isMobile = window.innerWidth < 640;

      if (isMobile) {
        setPosition({
          left: margin,
          top: rect.bottom + 8,
        });

        return;
      }

      const panelWidth = 380;

      let left = rect.right + 10;

      if (left + panelWidth > window.innerWidth - margin) {
        left = Math.max(margin, window.innerWidth - panelWidth - margin);
      }

      const top = Math.min(
        rect.bottom + 10,
        Math.max(margin, window.innerHeight - 160),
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

  const saveReadIds = (next: number[]) => {
    setReadIds(next);

    try {
      localStorage.setItem(READ_KEY, JSON.stringify(next));
    } catch {
      // localStorage может быть недоступен
    }
  };

  const markAllRead = () => {
    saveReadIds(
      Array.from(
        new Set([...readIds, ...announcements.map((item) => item.id)]),
      ),
    );
  };

  const markRead = (id: number) => {
    if (readIds.includes(id)) return;

    saveReadIds([...readIds, id]);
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
          <div
            ref={panelRef}
            style={{
              left: `${position.left}px`,
              top: `${position.top}px`,
              width: "min(380px, calc(100vw - 24px))",
            }}
            className="fixed z-[9999] max-h-[min(70vh,560px)] overflow-hidden rounded-xl border border-(--border) bg-(--bg-card) shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-(--border) px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell size={16} className="text-(--accent)" />

                <span className="text-sm font-semibold text-(--text-primary)">
                  Оповещения
                </span>

                {unreadCount > 0 && (
                  <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-medium text-red-500">
                    {unreadCount} новых
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {unreadAnnouncements.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-(--text-secondary) hover:bg-(--accent-dim) hover:text-(--accent)"
                  >
                    <CheckCheck size={14} />
                    Прочитать всё
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Закрыть"
                  className="rounded-md p-1 text-(--text-muted) hover:bg-(--accent-dim) hover:text-(--accent)"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="max-h-[calc(min(70vh,560px)-56px)] overflow-y-auto">
              {announcements.length === 0 && messages.length === 0 && (
                <div className="px-4 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-(--accent-dim)">
                    <Bell size={18} className="text-(--accent)" />
                  </div>

                  <p className="text-sm font-medium text-(--text-primary)">
                    Оповещений пока нет
                  </p>

                  <p className="mt-1 text-xs text-(--text-muted)">
                    Новые объявления и сообщения появятся здесь автоматически.
                  </p>
                </div>
              )}

              {messages.map((message) => (
                <Link
                  key={message.id}
                  href={`${chatBasePath}/${message.chat.uuid}`}
                  className="block border-b border-(--border) bg-blue-500/5 px-4 py-3 transition-colors last:border-b-0 hover:bg-blue-500/10"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />

                        <h3 className="truncate text-sm font-semibold text-(--text-primary)">
                          {message.user?.full_name ||
                            message.user?.username ||
                            "Новое сообщение"}
                        </h3>
                      </div>

                      <p className="mt-1 line-clamp-3 text-sm text-(--text-secondary)">
                        {message.content}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-(--text-muted)">
                        <span>
                          {new Date(message.created_at).toLocaleString(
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
                          {message.chat.kind === "direct"
                            ? "Личное сообщение"
                            : message.chat.name || "Чат"}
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

              {announcements.map((item) => {
                const isUnread = !readIds.includes(item.id);
                const createdAt = new Date(item.created_at);
                const href = item.link_url || null;

                const content = (
                  <div
                    className={`border-b border-(--border) px-4 py-3 transition-colors last:border-b-0 ${
                      isUnread ? "bg-(--accent-dim)/50" : ""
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
                            {createdAt.toLocaleString("ru-RU", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>

                          <span className="rounded-full bg-(--accent-dim) px-2 py-0.5 text-(--accent)">
                            {item.audience === "all"
                              ? "Для всех"
                              : item.audience === "admin"
                                ? "Админам"
                                : item.audience === "worker"
                                  ? "Сотрудникам"
                                  : item.audience === "client"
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
                          className="shrink-0 rounded-md p-1.5 text-(--text-muted) hover:bg-(--accent-dim) hover:text-(--accent)"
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
                    onClick={() => markRead(item.id)}
                    className="block"
                  >
                    {content}
                  </Link>
                ) : (
                  <div key={item.id}>{content}</div>
                );
              })}
            </div>

            <div className="border-t border-(--border) px-4 py-2 text-center text-[11px] text-(--text-muted)">
              Обновляется в реальном времени
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

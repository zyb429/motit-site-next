"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageCircle, X } from "lucide-react";
import {
  requestNotificationPermission,
  subscribeNotifications,
  type ChatNotificationMessage,
} from "@/lib/notifications/notification-stream";

type Toast = {
  key: string;
  href: string;
  message: ChatNotificationMessage;
  visible: boolean;
};

const MAX_TOASTS = 3;
const TOAST_TTL_MS = 6000;
const SEEN_LIMIT = 500;

function getChatBasePath(pathname: string) {
  return pathname.startsWith("/admin") ? "/admin/chat" : "/cabinet/chat";
}

function getSenderName(message: ChatNotificationMessage) {
  return message.user?.full_name || message.user?.username || "Новое сообщение";
}

function getPreview(message: ChatNotificationMessage) {
  if (message.kind === "file" && !message.content) return "Файл";

  return message.content.length > 140
    ? `${message.content.slice(0, 140)}…`
    : message.content;
}

function getChatLabel(message: ChatNotificationMessage) {
  return message.chat.kind === "direct"
    ? "Личное сообщение"
    : message.chat.name || "Чат";
}

function playTone() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const now = context.currentTime;

    [880, 1174.66].forEach((frequency, index) => {
      const start = now + index * 0.16;
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

      oscillator.connect(gain);
      gain.connect(context.destination);

      oscillator.start(start);
      oscillator.stop(start + 0.3);
    });

    window.setTimeout(() => void context.close(), 800);
  } catch {
    // Звук не критичен
  }
}

export function ChatNotifications() {
  const pathname = usePathname();
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  const seenRef = useRef<Set<string>>(new Set());
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const askOnce = () => {
      requestNotificationPermission();
      window.removeEventListener("pointerdown", askOnce);
      window.removeEventListener("keydown", askOnce);
    };

    window.addEventListener("pointerdown", askOnce);
    window.addEventListener("keydown", askOnce);

    return () => {
      window.removeEventListener("pointerdown", askOnce);
      window.removeEventListener("keydown", askOnce);
    };
  }, []);

  const dismiss = useCallback((key: string) => {
    setToasts((list) =>
      list.map((item) => (item.key === key ? { ...item, visible: false } : item)),
    );
    window.setTimeout(() => {
      setToasts((list) => list.filter((item) => item.key !== key));
    }, 300);
  }, []);

  useEffect(() => {
    return subscribeNotifications((data) => {
      const fresh = (data.newMessages ?? []).filter((message) => {
        const key = `message:${message.id}`;

        if (seenRef.current.has(key)) return false;

        seenRef.current.add(key);

        if (seenRef.current.size > SEEN_LIMIT) {
          const oldest = seenRef.current.values().next().value;
          if (oldest) seenRef.current.delete(oldest);
        }

        return true;
      });

      if (fresh.length === 0) return;

      const isPageVisible =
        document.visibilityState === "visible" && document.hasFocus();

      const incoming: Toast[] = [];

      fresh.forEach((message) => {
        const href = `${getChatBasePath(pathnameRef.current)}/${message.chat.uuid}`;

        if (isPageVisible && pathnameRef.current === href) return;

        if (
          document.visibilityState === "hidden" &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const notification = new Notification(getSenderName(message), {
            body: getPreview(message),
            tag: `chat:${message.chat.uuid}`,
          });

          notification.onclick = () => {
            window.focus();
            router.push(href);
            notification.close();
          };

          return;
        }

        incoming.push({
          key: `message:${message.id}`,
          href,
          message,
          visible: false,
        });
      });

      if (incoming.length === 0) return;

      playTone();

      setToasts((list) => [...list, ...incoming].slice(-MAX_TOASTS));

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setToasts((list) =>
            list.map((item) =>
              incoming.some((toast) => toast.key === item.key)
                ? { ...item, visible: true }
                : item,
            ),
          );
        });
      });

      incoming.forEach((toast) => {
        window.setTimeout(() => dismiss(toast.key), TOAST_TTL_MS);
      });
    });
  }, [dismiss, router]);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[10000] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((toast) => {
        const { message } = toast;

        return (
          <div
            key={toast.key}
            className={`pointer-events-auto flex items-start gap-2 rounded-xl border border-(--border) bg-(--bg-card) shadow-2xl transition-all duration-300 ease-out ${
              toast.visible
                ? "translate-x-0 opacity-100"
                : "translate-x-8 opacity-0"
            }`}
          >
            <Link
              href={toast.href}
              onClick={() => dismiss(toast.key)}
              className="block min-w-0 flex-1 px-4 py-3 transition-colors hover:bg-blue-500/5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />

                    <h3 className="truncate text-sm font-semibold text-(--text-primary)">
                      {getSenderName(message)}
                    </h3>
                  </div>

                  <p className="mt-1 line-clamp-2 text-sm text-(--text-secondary)">
                    {getPreview(message)}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-(--text-muted)">
                    <span>
                      {new Date(message.created_at).toLocaleString("ru-RU", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>

                    <span className="max-w-[180px] truncate rounded-full bg-blue-500/10 px-2 py-0.5 text-blue-500">
                      {getChatLabel(message)}
                    </span>
                  </div>
                </div>

                <span className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs text-(--text-secondary)">
                  <MessageCircle size={14} />
                  Открыть
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => dismiss(toast.key)}
              aria-label="Закрыть"
              className="mr-2 mt-3 shrink-0 rounded-md p-1 text-(--text-muted) hover:bg-(--accent-dim) hover:text-(--accent)"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

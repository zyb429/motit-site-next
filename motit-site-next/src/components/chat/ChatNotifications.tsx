"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X } from "lucide-react";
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
const TOAST_TTL_MS = 7000;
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

      const incoming: Toast[] = [];

      fresh.forEach((message) => {
        const href = `${getChatBasePath(pathnameRef.current)}/${message.chat.uuid}`;
        const isChatOpenAndVisible =
          document.visibilityState === "visible" &&
          pathnameRef.current === href;

        if (isChatOpenAndVisible) return;

        if (
          document.visibilityState === "hidden" &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const notification = new Notification(getSenderName(message), {
            body: `${getChatLabel(message)}\n${getPreview(message)}`,
            tag: `chat:${message.chat.uuid}`,
            icon: message.user?.avatar_url ?? "/motit_logo-transparent.png",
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

      const scheduleDismiss = (key: string) => {
        window.setTimeout(() => {
          if (document.visibilityState === "visible") {
            dismiss(key);
            return;
          }

          const onVisible = () => {
            if (document.visibilityState !== "visible") return;
            document.removeEventListener("visibilitychange", onVisible);
            scheduleDismiss(key);
          };

          document.addEventListener("visibilitychange", onVisible);
        }, TOAST_TTL_MS);
      };

      incoming.forEach((toast) => scheduleDismiss(toast.key));
    });
  }, [dismiss, router]);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[10000] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3">
      {toasts.map((toast) => {
        const { message } = toast;
        const initial = getSenderName(message).charAt(0).toUpperCase();

        return (
          <div
            key={toast.key}
            className={`pointer-events-auto relative rounded-lg border border-(--border) bg-(--bg-card) p-3 shadow-xl transition-all duration-300 ease-out ${
              toast.visible
                ? "translate-x-0 opacity-100"
                : "translate-x-8 opacity-0"
            }`}
          >
            <Link
              href={toast.href}
              onClick={() => dismiss(toast.key)}
              className="flex min-w-0 items-start gap-3 pr-6"
            >
              {message.user?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={message.user.avatar_url}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-md object-cover"
                />
              ) : (
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-(--accent-dim) text-xl font-semibold text-(--accent)">
                  {initial}
                </span>
              )}

              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-(--text-primary)">
                  {getSenderName(message)}
                </span>

                <span className="mt-0.5 line-clamp-2 block text-sm text-(--text-secondary)">
                  {getPreview(message)}
                </span>

                <span className="mt-1.5 block truncate text-xs text-(--text-muted)">
                  {getChatLabel(message)}
                </span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => dismiss(toast.key)}
              aria-label="Закрыть"
              className="absolute right-2 top-2 rounded-md p-1 text-(--text-muted) hover:bg-(--accent-dim) hover:text-(--accent)"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

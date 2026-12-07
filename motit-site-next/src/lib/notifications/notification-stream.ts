// src/lib/notifications/notification-stream.ts
"use client";

export type ChatNotificationMessage = {
  id: string;
  content: string;
  kind: string;
  created_at: string;
  chat: {
    uuid: string;
    name: string | null;
    kind: string;
  };
  user?: {
    uuid: string;
    username: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
};

export type NotificationPayload = {
  announcements: unknown[];
  messages: ChatNotificationMessage[];
  newAnnouncements: unknown[];
  newMessages: ChatNotificationMessage[];
};

type Listener = (payload: NotificationPayload) => void;

const listeners = new Set<Listener>();
let source: EventSource | null = null;
let reconnectTimer: number | undefined;

function connect() {
  if (source || listeners.size === 0) return;

  const current = new EventSource("/api/notifications/stream");
  source = current;

  current.addEventListener("notifications", (event) => {
    try {
      const data = JSON.parse((event as MessageEvent<string>).data) as NotificationPayload;
      listeners.forEach((listener) => listener(data));
    } catch {
      // Некорректный payload пропускаем
    }
  });

  current.onerror = () => {
    current.close();
    if (source === current) source = null;

    if (listeners.size === 0) return;

    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    reconnectTimer = window.setTimeout(connect, 3000);
  };
}

export function subscribeNotifications(listener: Listener) {
  listeners.add(listener);
  connect();

  return () => {
    listeners.delete(listener);

    if (listeners.size > 0) return;

    if (reconnectTimer) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = undefined;
    }

    if (source) {
      source.close();
      source = null;
    }
  };
}

export function requestNotificationPermission() {
  if (typeof Notification === "undefined") return;
  if (Notification.permission !== "default") return;

  void Notification.requestPermission();
}

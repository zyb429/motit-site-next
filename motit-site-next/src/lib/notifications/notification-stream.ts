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

export type AnnouncementNotification = {
    id: number;
    uuid: string;
    title: string;
    message: string;
    link_url: string | null;
    audience: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    created_by?: {
        username: string;
        full_name: string | null;
    } | null;
};

export type NotificationPayload = {
    announcements: AnnouncementNotification[];
    messages: ChatNotificationMessage[];
    newAnnouncements: AnnouncementNotification[];
    newMessages: ChatNotificationMessage[];
};

type Listener = (payload: NotificationPayload) => void;

const listeners = new Set<Listener>();

let source: EventSource | null = null;
let reconnectTimer: number | undefined;
let resumeId: string | null = null;

function connect() {
    if (source || listeners.size === 0) return;

    const url = resumeId
        ? `/api/notifications/stream?since=${encodeURIComponent(resumeId)}`
        : "/api/notifications/stream";

    const current = new EventSource(url);
    source = current;

    current.addEventListener("notifications", (event) => {
        const message = event as MessageEvent<string>;

        if (message.lastEventId) {
            resumeId = message.lastEventId;
        }

        try {
            const data = JSON.parse(message.data) as NotificationPayload;

            listeners.forEach((listener) => listener(data));
        } catch {
            // Некорректный payload пропускаем.
        }
    });

    current.onerror = () => {
        current.close();

        if (source === current) {
            source = null;
        }

        if (listeners.size === 0) return;

        if (reconnectTimer) {
            window.clearTimeout(reconnectTimer);
        }

        reconnectTimer = window.setTimeout(() => {
            reconnectTimer = undefined;
            connect();
        }, 1000);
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

        resumeId = null;
    };
}

export function requestNotificationPermission() {
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "default") return;

    void Notification.requestPermission();
}

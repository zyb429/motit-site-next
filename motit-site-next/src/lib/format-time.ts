/**
 * Время под сообщением. Всегда ЧЧ:ММ, независимо от даты.
 * Рендерить только на клиенте (через <ClientOnly>).
 */
export function formatMessageTime(date: Date | string | null): string {
    if (!date) return "";
    const d = typeof date === "string" ? new Date(date) : date;
    return d.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

/**
 * Компактное время для списка чатов.
 * Сегодня → ЧЧ:ММ, вчера → «Вчера», этот год → ДД.ММ, иначе → ДД.ММ.ГГГГ.
 * Рендерить только на клиенте.
 */
export function formatChatListTime(date: Date | string | null): string {
    if (!date) return "";
    const d = typeof date === "string" ? new Date(date) : date;
    const now = new Date();

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const messageDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

    if (messageDay.getTime() === today.getTime()) {
        return d.toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
        });
    }
    if (messageDay.getTime() === yesterday.getTime()) {
        return "Вчера";
    }
    if (d.getFullYear() === now.getFullYear()) {
        return d.toLocaleDateString("ru-RU", {
            day: "2-digit",
            month: "2-digit",
        });
    }
    return d.toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

/**
 * Дата-разделитель над группами сообщений.
 * Сегодня → «Сегодня», вчера → «Вчера»,
 * этот год → «1 октября», иначе → «1 октября 2025 г.».
 * Рендерить только на клиенте.
 */
export function formatMessageDateDivider(date: Date | string | null): string {
    if (!date) return "";
    const d = typeof date === "string" ? new Date(date) : date;
    const now = new Date();

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const messageDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

    if (messageDay.getTime() === today.getTime()) return "Сегодня";
    if (messageDay.getTime() === yesterday.getTime()) return "Вчера";

    if (d.getFullYear() === now.getFullYear()) {
        return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
    }
    return d.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

/**
 * Ключ дня (YYYY-MM-DD) для группировки сообщений по датам.
 * Использует локальные компоненты — на клиенте это «день пользователя».
 */
export function dayKey(date: Date | string): string {
    const d = typeof date === "string" ? new Date(date) : date;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

/**
 * Относительное время для событий.
 * Рендерить только на клиенте.
 */
export function formatRelativeTime(
    date: Date | string | null | undefined,
): string {
    if (!date) return "—";

    const d = typeof date === "string" ? new Date(date) : date;
    const diff = Date.now() - d.getTime();
    const sec = Math.floor(diff / 1000);

    if (sec < 60) return "только что";

    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} мин назад`;

    const hrs = Math.floor(min / 60);
    if (hrs < 24) return `${hrs} ч назад`;

    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days} дн назад`;

    const months = Math.floor(days / 30);
    if (months < 12) return `${months} мес назад`;

    return d.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

/**
 * Полная дата и время для подсказок.
 * Рендерить только на клиенте.
 */
export function formatFullDateTime(
    date: Date | string | null | undefined,
): string {
    if (!date) return "—";

    const d = typeof date === "string" ? new Date(date) : date;

    return d.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

/**
 * Заголовок дня для группировки событий.
 * Сегодня → «Сегодня», вчера → «Вчера»,
 * в течение недели → день недели,
 * иначе → «1 октября 2025 г.».
 * Рендерить только на клиенте.
 */
export function formatDayGroupLabel(
    date: Date | string | null | undefined,
): string {
    if (!date) return "—";

    const d = typeof date === "string" ? new Date(date) : date;
    const now = new Date();

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round(
        (today.getTime() - target.getTime()) / 86_400_000,
    );

    if (diffDays === 0) return "Сегодня";
    if (diffDays === 1) return "Вчера";

    if (diffDays > 0 && diffDays < 7) {
        return d.toLocaleDateString("ru-RU", { weekday: "long" });
    }

    return d.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

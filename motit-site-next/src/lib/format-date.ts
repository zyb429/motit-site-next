// src/lib/format-date.ts
import type { AdminLanguageCode, LanguageCode } from "./i18n";

const LOCALE_TAG: Record<LanguageCode | AdminLanguageCode, string> = {
    ru: "ru-RU",
    en: "en-US",
    be: "be-BY",
};

export function formatDateTime(
    date: Date | string | null | undefined,
    timeZone: string,
    locale: LanguageCode | AdminLanguageCode = "ru",
    opts?: Intl.DateTimeFormatOptions,
): string {
    if (!date) return "—";
    const d = typeof date === "string" ? new Date(date) : date;
    return new Intl.DateTimeFormat(LOCALE_TAG[locale], {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        ...opts,
    }).format(d);
}

export function formatDate(
    date: Date | string | null | undefined,
    timeZone: string,
    locale: LanguageCode | AdminLanguageCode = "ru",
    opts?: Intl.DateTimeFormatOptions,
): string {
    if (!date) return "—";
    const d = typeof date === "string" ? new Date(date) : date;
    return new Intl.DateTimeFormat(LOCALE_TAG[locale], {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        ...opts,
    }).format(d);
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

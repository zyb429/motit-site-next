"use server";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@generated/prisma/client";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { CUSTOM_SOCIAL_VALUE } from "@/lib/social-options";
import { isAdminLanguage, isLanguage, isTimezone } from "@/lib/i18n";
import { logActivity } from "@/lib/activity";

type Result = { ok?: boolean; error?: string };

type SettingsSection =
    | "general"
    | "contacts"
    | "social"
    | "social_options"
    | "seo"
    | "analytics"
    | "notifications"
    | "appearance";

async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user?.isAdmin) throw new Error("Forbidden");
    return user;
}

const SETTING_FIELD_LABELS: Record<string, string> = {
    // general
    siteName: "Название сайта",
    description: "Описание сайта",
    language: "Язык",
    siteLocale: "Язык публичного сайта",
    adminLocale: "Язык админки",
    timezone: "Часовой пояс",

    // contacts
    contactEmail: "Контактный email",
    contactEmails: "Контактные email-адреса",
    contactPhone: "Контактный телефон",
    contactPhones: "Контактные телефоны",
    address: "Адрес",
    addresses: "Адреса",
    workHours: "Часы работы",

    // social
    socialLinks: "Социальные ссылки",

    // seo
    seoTitle: "SEO Title",
    seoDescription: "SEO Description",
    seoKeywords: "SEO Keywords",
    ogImageUrl: "OG Image URL",
    ogImageSvg: "OG Image SVG",
    robots: "Robots",

    // analytics
    analyticsGaId: "Google Analytics ID",
    analyticsYmId: "Yandex Metrika ID",

    // notifications
    notificationEmails: "Email для уведомлений",

    // appearance
    logoLightUrl: "Логотип (светлая тема)",
    logoDarkUrl: "Логотип (тёмная тема)",
    faviconUrl: "Favicon URL",
    faviconSvg: "Favicon SVG",
    accentColor: "Основной цвет сайта",

    // social_options
    social_options: "Список соцсетей",
};

function toJsonValue(value: unknown): Prisma.InputJsonValue {
    const serialized = JSON.stringify(value);

    if (serialized === undefined) {
        return null as unknown as Prisma.InputJsonValue;
    }

    return JSON.parse(serialized) as Prisma.InputJsonValue;
}

function isSameSettingValue(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a == null && b == null) return true;
    if (a == null || b == null) return false;

    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b)) return false;
        if (a.length !== b.length) return false;
        try {
            return JSON.stringify(a) === JSON.stringify(b);
        } catch {
            return false;
        }
    }

    if (typeof a === "object" && typeof b === "object") {
        try {
            return JSON.stringify(a) === JSON.stringify(b);
        } catch {
            return false;
        }
    }

    return false;
}

async function updateSite(
    id: number,
    data: Record<string, unknown>,
    section: SettingsSection,
): Promise<Result> {
    try {
        const user = await requireAdmin();

        const before = await prisma.siteSettings.findUnique({ where: { id } });

        if (!before) {
            return { error: "Настройки не найдены" };
        }

        const changes: Array<{
            field: string;
            label: string;
            oldValue: unknown;
            newValue: unknown;
        }> = [];

        for (const [field, newValue] of Object.entries(data)) {
            const oldValue = (before as Record<string, unknown>)[field];

            if (!isSameSettingValue(oldValue, newValue)) {
                changes.push({
                    field,
                    label: SETTING_FIELD_LABELS[field] ?? field,
                    oldValue,
                    newValue,
                });
            }
        }

        if (changes.length === 0) {
            return { ok: true };
        }

        await prisma.siteSettings.update({ where: { id }, data });

        await logActivity({
            actorUuid: user.uuid,
            targetType: "settings",
            targetId: id,
            action: "update",
            meta: toJsonValue({
                section,
                changes,
                changedFields: changes.map((c) => c.field),
                fields: Object.keys(data),
            }),
        });

        revalidatePath("/", "layout");
        return { ok: true };
    } catch (e) {
        return { error: (e as Error).message };
    }
}

export async function updateGeneralSettings(
    _: unknown,
    fd: FormData,
): Promise<Result> {
    const siteLocaleRaw = String(fd.get("siteLocale") ?? "");
    const adminLocaleRaw = String(fd.get("adminLocale") ?? "");
    const timezoneRaw = String(fd.get("timezone") ?? "");

    if (!isLanguage(siteLocaleRaw)) {
        return { error: "Некорректный язык публичного сайта" };
    }
    if (!isAdminLanguage(adminLocaleRaw)) {
        return { error: "Некорректный язык админки" };
    }
    if (!isTimezone(timezoneRaw)) {
        return { error: "Некорректный часовой пояс" };
    }

    return updateSite(
        Number(fd.get("id")),
        {
            siteName: String(fd.get("siteName") ?? ""),
            description: String(fd.get("description") ?? ""),
            language: siteLocaleRaw,
            siteLocale: siteLocaleRaw,
            adminLocale: adminLocaleRaw,
            timezone: timezoneRaw,
        },
        "general",
    );
}

export async function updateContacts(
    _: unknown,
    fd: FormData,
): Promise<Result> {
    let contactEmails: { email: string; comment?: string }[] | null = null;

    const rawEmails = fd.get("contactEmails");
    if (typeof rawEmails === "string" && rawEmails.trim()) {
        try {
            const parsed = JSON.parse(rawEmails);
            if (Array.isArray(parsed)) {
                contactEmails = parsed
                    .filter(
                        (o) =>
                            o &&
                            typeof o === "object" &&
                            typeof o.email === "string" &&
                            o.email.trim(),
                    )
                    .map((o) => ({
                        email: String(o.email).trim(),
                        ...(typeof o.comment === "string" && o.comment.trim()
                            ? { comment: o.comment.trim() }
                            : {}),
                    }));
            }
        } catch {
            return { error: "Некорректный JSON в email-адресах" };
        }
    }

    let contactPhones: { phone: string; comment?: string }[] | null = null;

    const rawPhones = fd.get("contactPhones");
    if (typeof rawPhones === "string" && rawPhones.trim()) {
        try {
            const parsed = JSON.parse(rawPhones);
            if (Array.isArray(parsed)) {
                contactPhones = parsed
                    .filter(
                        (o) =>
                            o &&
                            typeof o === "object" &&
                            typeof o.phone === "string" &&
                            o.phone.trim(),
                    )
                    .map((o) => ({
                        phone: String(o.phone).trim(),
                        ...(typeof o.comment === "string" && o.comment.trim()
                            ? { comment: o.comment.trim() }
                            : {}),
                    }));
            }
        } catch {
            return { error: "Некорректный JSON в телефонах" };
        }
    }

    let addresses: { address: string; comment?: string }[] | null = null;

    const rawAddresses = fd.get("addresses");
    if (typeof rawAddresses === "string" && rawAddresses.trim()) {
        try {
            const parsed = JSON.parse(rawAddresses);
            if (Array.isArray(parsed)) {
                addresses = parsed
                    .filter(
                        (o) =>
                            o &&
                            typeof o === "object" &&
                            typeof o.address === "string" &&
                            o.address.trim(),
                    )
                    .map((o) => ({
                        address: String(o.address).trim(),
                        ...(typeof o.comment === "string" && o.comment.trim()
                            ? { comment: o.comment.trim() }
                            : {}),
                    }));
            }
        } catch {
            return { error: "Некорректный JSON в адресах" };
        }
    }

    return updateSite(
        Number(fd.get("id")),
        {
            contactEmail: contactEmails?.[0]?.email ?? "",
            contactEmails,
            contactPhone: contactPhones?.[0]?.phone ?? "",
            contactPhones,
            address: addresses?.[0]?.address ?? "",
            addresses,
            workHours: String(fd.get("workHours") ?? ""),
        },
        "contacts",
    );
}

export async function updateSocial(_: unknown, fd: FormData): Promise<Result> {
    const raw = String(fd.get("socialLinks") ?? "{}");
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return { error: "Некорректный JSON" };
    }
    return updateSite(Number(fd.get("id")), { socialLinks: parsed }, "social");
}

export async function updateSocialOptions(fd: FormData): Promise<Result> {
    try {
        const user = await requireAdmin();

        type Item = { label: string; value: string; icon?: string };
        const items: Item[] = [];

        const rawItems = fd.get("items");
        if (typeof rawItems === "string") {
            try {
                const parsed = JSON.parse(rawItems);
                if (Array.isArray(parsed)) {
                    for (const o of parsed) {
                        if (
                            !o ||
                            typeof o.label !== "string" ||
                            typeof o.value !== "string"
                        ) {
                            continue;
                        }
                        const value = o.value.trim();
                        if (!value || value === CUSTOM_SOCIAL_VALUE) continue;
                        items.push({
                            label: o.label.trim(),
                            value,
                            icon:
                                typeof o.icon === "string" && o.icon.trim()
                                    ? o.icon.trim()
                                    : undefined,
                        });
                    }
                }
            } catch {
                // ignore
            }
        }

        const rawNew = fd.get("newItem");
        if (typeof rawNew === "string") {
            try {
                const o = JSON.parse(rawNew);
                if (
                    o &&
                    typeof o.label === "string" &&
                    typeof o.value === "string" &&
                    o.label.trim() &&
                    o.value.trim() &&
                    o.value.trim() !== CUSTOM_SOCIAL_VALUE &&
                    !items.some((it) => it.value === o.value.trim())
                ) {
                    items.push({
                        label: o.label.trim(),
                        value: o.value.trim(),
                        icon:
                            typeof o.icon === "string" && o.icon.trim()
                                ? o.icon.trim()
                                : undefined,
                    });
                }
            } catch {
                // ignore
            }
        }

        const beforeRow = await prisma.globalSettings.findUnique({
            where: { key: "social_options" },
        });

        const beforeItems = Array.isArray(beforeRow?.value)
            ? (beforeRow!.value as unknown[])
            : [];

        await prisma.globalSettings.upsert({
            where: { key: "social_options" },
            update: { value: items },
            create: { key: "social_options", value: items },
        });

        await logActivity({
            actorUuid: user.uuid,
            targetType: "settings",
            targetId: null,
            action: "update",
            meta: toJsonValue({
                section: "social_options",
                changes: [
                    {
                        field: "social_options",
                        label: "Список соцсетей",
                        oldValue: beforeItems,
                        newValue: items,
                    },
                ],
                changedFields: ["social_options"],
                count: items.length,
            }),
        });

        revalidatePath("/admin/settings/social");
        revalidatePath("/admin/settings/puck-footer");
        revalidatePath("/", "layout");

        return { ok: true };
    } catch (e) {
        console.error("[updateSocialOptions]", e);
        return {
            error:
                e instanceof Error ? e.message : "Не удалось сохранить соцсети",
        };
    }
}

export async function updateSeo(_: unknown, fd: FormData): Promise<Result> {
    const ogImageSvgRaw = String(fd.get("ogImageSvg") ?? "");
    const trimmed = ogImageSvgRaw.trim();
    const ogImageSvg = trimmed.toLowerCase().startsWith("<svg")
        ? trimmed
        : null;

    return updateSite(
        Number(fd.get("id")),
        {
            seoTitle: String(fd.get("seoTitle") ?? ""),
            seoDescription: String(fd.get("seoDescription") ?? ""),
            seoKeywords: String(fd.get("seoKeywords") ?? ""),
            ogImageUrl: String(fd.get("ogImageUrl") ?? ""),
            ogImageSvg,
            robots: String(fd.get("robots") ?? "index,follow"),
        },
        "seo",
    );
}

export async function updateAnalytics(
    _: unknown,
    fd: FormData,
): Promise<Result> {
    return updateSite(
        Number(fd.get("id")),
        {
            analyticsGaId: String(fd.get("analyticsGaId") ?? ""),
            analyticsYmId: String(fd.get("analyticsYmId") ?? ""),
        },
        "analytics",
    );
}

export async function updateNotifications(
    _: unknown,
    fd: FormData,
): Promise<Result> {
    const raw = String(fd.get("notificationEmails") ?? "[]");
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return { error: "Некорректный JSON" };
    }
    return updateSite(
        Number(fd.get("id")),
        { notificationEmails: parsed },
        "notifications",
    );
}

export async function updateAppearance(
    _: unknown,
    fd: FormData,
): Promise<Result> {
    const faviconSvgRaw = String(fd.get("faviconSvg") ?? "");
    const trimmed = faviconSvgRaw.trim();
    const faviconSvg = trimmed.toLowerCase().startsWith("<svg")
        ? trimmed
        : null;

    const accentColor = String(fd.get("accentColor") ?? "").trim();

    const isHexColor =
        /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(accentColor);

    const rgbMatch = accentColor.match(
        /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(\d*\.?\d+)\s*)?\)$/i,
    );

    let isValidRgb = false;

    if (rgbMatch) {
        const [, r, g, b, alpha] = rgbMatch;

        const channels = [Number(r), Number(g), Number(b)];

        const validChannels = channels.every(
            (channel) =>
                Number.isInteger(channel) &&
                channel >= 0 &&
                channel <= 255,
        );

        const validAlpha =
            alpha === undefined ||
            (Number.isFinite(Number(alpha)) &&
                Number(alpha) >= 0 &&
                Number(alpha) <= 1);

        const isRgba = accentColor.toLowerCase().startsWith("rgba(");

        isValidRgb =
            validChannels &&
            validAlpha &&
            (isRgba ? alpha !== undefined : alpha === undefined);
    }

    if (!isHexColor && !isValidRgb) {
        return { error: "Некорректный формат основного цвета" };
    }

    return updateSite(
        Number(fd.get("id")),
        {
            logoLightUrl: String(fd.get("logoLightUrl") ?? ""),
            logoDarkUrl: String(fd.get("logoDarkUrl") ?? ""),
            faviconUrl: String(fd.get("faviconUrl") ?? ""),
            faviconSvg,
            accentColor,
        },
        "appearance",
    );
}

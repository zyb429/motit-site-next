import { PrismaClient, type Prisma } from "@generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

type RawHeaderValue = {
    logo?: { text?: string; href?: string; image_url?: string | null };
    nav?: Array<{
        label?: string;
        href?: string;
        external?: boolean;
    }>;
    cta?: { label?: string; href?: string; enabled?: boolean };
};

type RawFooterValue = {
    logo?: {
        text?: string;
        href?: string;
        image_url?: string | null;
        description?: string;
    };
    columns?: Array<{
        title?: string;
        type?: string;
        links?: Array<{
            label?: string;
            href?: string;
            external?: boolean;
        }>;
        contacts?: Array<{
            icon?: string;
            text?: string;
            href?: string;
        }>;
        support?: {
            enabled?: boolean;
            text?: string;
            button_label?: string;
            button_href?: string;
            button_icon?: boolean;
        };
    }>;
    social?: Array<{ name?: string; href?: string }>;
    copyright?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asRawHeader(value: unknown): RawHeaderValue {
    return isRecord(value) ? (value as RawHeaderValue) : {};
}

function asRawFooter(value: unknown): RawFooterValue {
    return isRecord(value) ? (value as RawFooterValue) : {};
}

function headerToProps(v: RawHeaderValue) {
    return {
        logoText: v.logo?.text ?? "Motit",
        logoHref: v.logo?.href ?? "/",
        logoImageUrl: v.logo?.image_url ?? null,
        nav: Array.isArray(v.nav)
            ? v.nav.map((n) => ({
                  label: String(n?.label ?? ""),
                  href: String(n?.href ?? ""),
                  external: Boolean(n?.external),
              }))
            : [],
        ctaLabel: v.cta?.label ?? "Связаться",
        ctaHref: v.cta?.href ?? "/contacts",
        ctaEnabled: v.cta?.enabled ?? true,
    };
}

function footerToProps(v: RawFooterValue) {
    return {
        logoText: v.logo?.text ?? "МОТИТ",
        logoHref: v.logo?.href ?? "/",
        logoImageUrl: v.logo?.image_url ?? null,
        description: v.logo?.description ?? "",
        columns: Array.isArray(v.columns)
            ? v.columns.map((c) => ({
                  title: String(c?.title ?? ""),
                  type: c?.type ?? "links",
                  links: Array.isArray(c?.links)
                      ? c.links.map((l) => ({
                            label: String(l?.label ?? ""),
                            href: String(l?.href ?? ""),
                            external: Boolean(l?.external),
                        }))
                      : [],
                  contacts: Array.isArray(c?.contacts)
                      ? c.contacts.map((x) => ({
                            icon: x?.icon ?? "phone",
                            text: String(x?.text ?? ""),
                            href: String(x?.href ?? ""),
                        }))
                      : [],
                  support: c?.support
                      ? {
                            enabled: Boolean(c.support.enabled ?? true),
                            text: String(c.support.text ?? ""),
                            button_label: String(
                                c.support.button_label ?? "ТЕХПОДДЕРЖКА",
                            ),
                            button_href: String(
                                c.support.button_href ?? "/support",
                            ),
                            button_icon: Boolean(c.support.button_icon ?? true),
                        }
                      : {
                            enabled: false,
                            text: "",
                            button_label: "ТЕХПОДДЕРЖКА",
                            button_href: "/support",
                            button_icon: true,
                        },
              }))
            : [],
        social: Array.isArray(v.social)
            ? v.social.map((s) => ({
                  name: String(s?.name ?? ""),
                  href: String(s?.href ?? ""),
              }))
            : [],
        copyright: v?.copyright ?? "© Motit",
    };
}

async function upsertPuckSetting(
    key: "puck_header" | "puck_footer",
    type: "Header" | "Footer",
    props: Record<string, unknown>,
) {
    const value = {
        content: [{ type, props }],
        root: { props: {} },
        zones: {},
    };

    // FIX: value — JSON-совместимая структура, но TS не может это доказать
    // из-за отсутствия index signature у вложенных объектов.
    const jsonValue = value as unknown as Prisma.InputJsonValue;

    await prisma.globalSettings.upsert({
        where: { key },
        create: { key, value: jsonValue },
        update: { value: jsonValue },
    });
}

async function main() {
    const header = await prisma.globalSettings.findUnique({
        where: { key: "header" },
    });
    if (header?.value) {
        await upsertPuckSetting(
            "puck_header",
            "Header",
            headerToProps(asRawHeader(header.value)),
        );
        console.log("puck_header ← header");
    }

    const footer = await prisma.globalSettings.findUnique({
        where: { key: "footer" },
    });
    if (footer?.value) {
        await upsertPuckSetting(
            "puck_footer",
            "Footer",
            footerToProps(asRawFooter(footer.value)),
        );
        console.log("puck_footer ← footer");
    }
}

main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());

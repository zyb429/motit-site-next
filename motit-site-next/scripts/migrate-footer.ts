// scripts/migrate-footer.ts
import { PrismaClient, type Prisma } from "@generated/prisma/client";

const prisma = new PrismaClient();

type PuckBlock = {
    type: string;
    props: Record<string, unknown>;
};

type PuckData = {
    content: PuckBlock[];
    root?: { props?: Record<string, unknown> };
    zones?: Record<string, PuckBlock[]>;
};

type FooterProps = {
    logoText?: string;
    logoHref?: string;
    logoImageUrl?: string;
    description?: string;
    social?: Array<{ name?: string; href?: string }>;
    columns?: Array<{
        title?: string;
        width?: number;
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
    copyright?: string;
};

function isPuckData(value: unknown): value is PuckData {
    if (typeof value !== "object" || value === null) return false;
    const candidate = value as Record<string, unknown>;
    return Array.isArray(candidate.content);
}

async function migrateFooter() {
    // Используем модель GlobalSettings и поле value (JSON)
    const row = await prisma.globalSettings.findUnique({
        where: { key: "puck_footer" },
    });

    if (!row || !row.value) {
        console.log("Данные puck_footer не найдены.");
        return;
    }

    const legacyData: unknown = row.value;

    if (!isPuckData(legacyData)) {
        console.log("Данные puck_footer имеют неожиданную структуру.");
        return;
    }

    // 1. Ищем старый компонент Footer
    const oldFooter = legacyData.content.find(
        (c): c is PuckBlock & { props: FooterProps } => c.type === "Footer",
    );

    if (!oldFooter) {
        console.log(
            "Компонент Footer не найден. Возможно, миграция уже выполнена.",
        );
        return;
    }

    const oldProps = oldFooter.props;
    const now = Date.now();

    // 2. Собираем новые компоненты
    const newColumns: PuckBlock[] = [
        {
            type: "FooterBrand",
            props: {
                id: `FooterBrand-${now}`,
                logoText: oldProps.logoText || "МОТИТ",
                logoHref: oldProps.logoHref || "/",
                logoImageUrl: oldProps.logoImageUrl || "",
                description: oldProps.description || "",
                social: oldProps.social || [],
                width: 3,
            },
        },
    ];

    (oldProps.columns || []).forEach((col, index) => {
        newColumns.push({
            type: "FooterColumn",
            props: {
                id: `FooterColumn-${index}-${now}`,
                title: col.title || "",
                width: col.width || 3,
                type: col.type || "links",
                links: col.links || [],
                contacts: col.contacts || [],
                support: col.support || {
                    enabled: false,
                    text: "",
                    button_label: "",
                    button_href: "",
                    button_icon: true,
                },
            },
        });
    });

    const newBottom: PuckBlock[] = [
        {
            type: "FooterBottom",
            props: {
                id: `FooterBottom-${now}`,
                copyright:
                    oldProps.copyright || "© 2026 МОТИТ. Все права защищены.",
                credit: "Разработано в МОТИТ",
            },
        },
    ];

    // 3. Новый контейнер
    const newFooter: PuckBlock = {
        type: "FooterContainer",
        props: {
            id: `FooterContainer-${now}`,
            columns: newColumns,
            bottom: newBottom,
        },
    };

    // 4. Заменяем Footer на FooterContainer
    const newContent = legacyData.content.map((c) =>
        c.type === "Footer" ? newFooter : c,
    );

    const newData: PuckData = { ...legacyData, content: newContent };

    // 5. Сохраняем в GlobalSettings.value
    // FIX: PuckData — JSON-совместимая структура, но TS не может это
    // доказать из-за отсутствия index signature у PuckBlock.
    await prisma.globalSettings.update({
        where: { key: "puck_footer" },
        data: { value: newData as unknown as Prisma.InputJsonValue },
    });

    console.log("Миграция завершена:", JSON.stringify(newFooter, null, 2));
}

migrateFooter()
    .catch(console.error)
    .finally(() => prisma.$disconnect());

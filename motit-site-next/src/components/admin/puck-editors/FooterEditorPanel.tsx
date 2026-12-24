"use client";

// Панель редактирования футера. Формат данных совпадает с footerConfig:
// меняются только props компонента Footer через dispatch Puck.
// Поле соцсетей переиспользуется из createSocialField без изменений.

import { useMemo, useState } from "react";
import {
    ArrowUpCircle,
    ChevronDown,
    Columns3,
    Image as ImageIcon,
    Palette,
    Share2,
    TextCursorInput,
} from "lucide-react";
import type { FooterBlockProps } from "@/components/puck/FooterBlock";
import { ImageUploadInput } from "@/components/puck/ImageUploadField";
import { createSocialField } from "@/components/puck/SocialField";
import type { SocialOption } from "@/lib/social-options";
import {
    AddButton,
    CountBadge,
    Field,
    HintChip,
    ListRow,
    RangeInput,
    RowControls,
    Section,
    SelectInput,
    StyleCard,
    TextArea,
    TextInput,
    Toggle,
    moveItem,
    useBlockEditor,
} from "./editor-ui";

type Column = FooterBlockProps["columns"][number];
type FooterLink = Column["links"][number];
type FooterContact = Column["contacts"][number];

const LINK_PRESETS: Array<{ label: string; item: FooterLink }> = [
    {
        label: "Направления",
        item: { label: "Направления", href: "/#directions", external: false },
    },
    {
        label: "О нас",
        item: { label: "О нас", href: "/#about", external: false },
    },
    {
        label: "Контакты",
        item: { label: "Контакты", href: "/#contact", external: false },
    },
    {
        label: "Блог",
        item: { label: "Блог", href: "/blog", external: false },
    },
    {
        label: "FAQ",
        item: { label: "FAQ", href: "/#faq", external: false },
    },
    {
        label: "Личный кабинет",
        item: { label: "Личный кабинет", href: "/login", external: false },
    },
    {
        label: "Политика конфиденциальности",
        item: {
            label: "Политика конфиденциальности",
            href: "/privacy-policy",
            external: false,
        },
    },
];

const COLUMN_TYPE_LABELS: Record<Column["type"], string> = {
    links: "Ссылки",
    contacts: "Контакты",
    support: "Поддержка",
};

const emptySupport = () => ({
    enabled: false,
    text: "",
    button_label: "",
    button_href: "",
    button_icon: true,
});

const isExternalHref = (href: string) => {
    const value = href.trim();

    return /^(https?:\/\/|mailto:|tel:)/i.test(value);
};

function FooterStylePreview({
    kind,
}: {
    kind: "classic" | "compact" | "centered";
}) {
    const col = (
        <div className="space-y-0.5">
            <div className="h-1 w-5 rounded-full bg-(--puck-color-text-secondary)" />
            <div className="h-0.5 w-4 rounded-full bg-(--puck-color-text-muted)" />
            <div className="h-0.5 w-4 rounded-full bg-(--puck-color-text-muted)" />
        </div>
    );

    return (
        <div
            className={`border-t border-(--puck-color-border) bg-(--puck-color-surface) px-1.5 ${
                kind === "compact" ? "py-1" : "py-2"
            }`}
        >
            <div
                className={`grid grid-cols-4 ${kind === "compact" ? "gap-1" : "gap-2"} ${
                    kind === "centered"
                        ? "justify-items-center text-center"
                        : ""
                }`}
            >
                <div className="space-y-0.5">
                    <div className="h-1.5 w-6 rounded-sm bg-(--puck-color-interactive-active)" />
                    <div className="h-0.5 w-5 rounded-full bg-(--puck-color-text-muted)" />
                </div>

                {col}
                {col}
                {col}
            </div>
        </div>
    );
}

function contactHrefSuggestion(contact: FooterContact): string | null {
    const text = contact.text?.trim() ?? "";

    if (!text || contact.href?.trim()) {
        return null;
    }

    if (contact.icon === "phone") {
        const digits = text.replace(/\D/g, "");

        if (!digits) {
            return null;
        }

        const hasLeadingPlus = text.trim().startsWith("+");

        return `tel:${hasLeadingPlus ? "+" : ""}${digits}`;
    }

    if (contact.icon === "mail" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
        return `mailto:${text}`;
    }

    return null;
}

function cloneColumn(column: Column): Column {
    return {
        ...column,
        links: (column.links ?? []).map((link) => ({ ...link })),
        contacts: (column.contacts ?? []).map((contact) => ({
            ...contact,
        })),
        support: column.support ? { ...column.support } : emptySupport(),
    };
}

export function FooterEditorPanel({
    socialOptions,
}: {
    socialOptions: SocialOption[];
}) {
    const { props, patch, exists } = useBlockEditor<FooterBlockProps>("Footer");

    const [openColumn, setOpenColumn] = useState<number | null>(0);

    const socialField = useMemo(
        () => createSocialField(socialOptions),
        [socialOptions],
    );

    const SocialRender = socialField.render;

    if (!exists) {
        return (
            <div className="p-4 text-sm text-(--puck-color-text-muted)">
                Блок футера не найден на странице.
            </div>
        );
    }

    const columns = props.columns ?? [];

    const updateColumn = (index: number, partial: Partial<Column>) => {
        patch({
            columns: columns.map((column, i) =>
                i === index ? { ...column, ...partial } : column,
            ),
        });
    };

    const columnIssues = columns.filter((column) => {
        if (!column.title?.trim()) {
            return true;
        }

        if (column.type === "links") {
            return (column.links ?? []).some(
                (link) => !link.label?.trim() || !link.href?.trim(),
            );
        }

        if (column.type === "contacts") {
            return (column.contacts ?? []).some(
                (contact) => !contact.text?.trim(),
            );
        }

        return false;
    }).length;

    const logoImageValue =
        typeof props.logoImageUrl === "string"
            ? props.logoImageUrl
            : (props.logoImageUrl?.url ?? null);

    const insertYear = () => {
        const year = String(new Date().getFullYear());
        const current = props.copyright ?? "";

        patch({
            copyright: /20\d{2}/.test(current)
                ? current.replace(/20\d{2}/, year)
                : `${current} ${year}`.trim(),
        });
    };

    const removeColumn = (index: number) => {
        const nextColumns = columns.filter((_, i) => i !== index);

        patch({ columns: nextColumns });

        setOpenColumn((current) => {
            if (current === null) {
                return null;
            }

            if (current === index) {
                return nextColumns.length === 0
                    ? null
                    : Math.min(index, nextColumns.length - 1);
            }

            return current > index ? current - 1 : current;
        });
    };

    const moveColumn = (index: number, direction: -1 | 1) => {
        const targetIndex = index + direction;

        if (targetIndex < 0 || targetIndex >= columns.length) {
            return;
        }

        patch({
            columns: moveItem(columns, index, targetIndex),
        });

        setOpenColumn((current) => {
            if (current === index) {
                return targetIndex;
            }

            if (current === targetIndex) {
                return index;
            }

            return current;
        });
    };

    return (
        <div className="space-y-3 p-3">
            <Section icon={<Palette size={14} />} title="Стиль футера">
                <div className="flex gap-2">
                    <StyleCard
                        title="Классика"
                        description="Просторная сетка, как сейчас"
                        selected={(props.variant ?? "classic") === "classic"}
                        onClick={() => patch({ variant: "classic" })}
                        preview={<FooterStylePreview kind="classic" />}
                    />

                    <StyleCard
                        title="Компакт"
                        description="Меньше отступов, плотнее сетка"
                        selected={props.variant === "compact"}
                        onClick={() => patch({ variant: "compact" })}
                        preview={<FooterStylePreview kind="compact" />}
                    />

                    <StyleCard
                        title="По центру"
                        description="Бренд и колонки по центру"
                        selected={props.variant === "centered"}
                        onClick={() => patch({ variant: "centered" })}
                        preview={<FooterStylePreview kind="centered" />}
                    />
                </div>

                <Field label="Вид иконок соцсетей">
                    <SelectInput
                        value={props.socialStyle ?? "square"}
                        onChange={(value) =>
                            patch({
                                socialStyle: value as
                                    "square" | "circle" | "ghost",
                            })
                        }
                        options={[
                            { label: "Квадратные с фоном", value: "square" },
                            { label: "Круглые", value: "circle" },
                            { label: "Без фона (ghost)", value: "ghost" },
                        ]}
                    />
                </Field>

                <Toggle
                    checked={props.showThemeToggle !== false}
                    onChange={(value) => patch({ showThemeToggle: value })}
                    label="Переключатель темы в нижней строке"
                />
            </Section>

            <Section icon={<ImageIcon size={14} />} title="Логотип и описание">
                <div className="grid grid-cols-2 gap-2">
                    <Field label="Текст логотипа">
                        <TextInput
                            value={props.logoText ?? ""}
                            onChange={(value) => patch({ logoText: value })}
                            placeholder="МОТИТ"
                        />
                    </Field>

                    <Field label="Ссылка логотипа">
                        <TextInput
                            value={props.logoHref ?? ""}
                            onChange={(value) => patch({ logoHref: value })}
                            placeholder="/"
                        />
                    </Field>
                </div>

                <Field label="Изображение логотипа (необязательно)">
                    <ImageUploadInput
                        value={logoImageValue}
                        onChange={(value) => patch({ logoImageUrl: value })}
                    />
                </Field>

                <Field
                    label="Описание под логотипом"
                    hint={
                        <span className="text-[11px] text-(--puck-color-text-muted)">
                            {(props.description ?? "").length} симв.
                        </span>
                    }
                >
                    <TextArea
                        value={props.description ?? ""}
                        onChange={(value) => patch({ description: value })}
                        rows={3}
                        placeholder="Пара предложений о компании"
                    />
                </Field>
            </Section>

            <Section
                icon={<Share2 size={14} />}
                title="Соцсети"
                defaultOpen={false}
            >
                <SocialRender
                    field={socialField}
                    name="social"
                    id="social"
                    value={props.social ?? []}
                    onChange={(value) => patch({ social: value })}
                />
            </Section>

            <Section
                icon={<Columns3 size={14} />}
                title="Колонки"
                badge={<CountBadge count={columnIssues} />}
            >
                {columns.map((column, index) => {
                    const open = openColumn === index;
                    const links = column.links ?? [];
                    const contacts = column.contacts ?? [];
                    const support = column.support ?? emptySupport();

                    const updateLink = (
                        linkIndex: number,
                        partial: Partial<FooterLink>,
                    ) =>
                        updateColumn(index, {
                            links: links.map((link, i) =>
                                i === linkIndex
                                    ? { ...link, ...partial }
                                    : link,
                            ),
                        });

                    const updateContact = (
                        contactIndex: number,
                        partial: Partial<FooterContact>,
                    ) =>
                        updateColumn(index, {
                            contacts: contacts.map((contact, i) =>
                                i === contactIndex
                                    ? { ...contact, ...partial }
                                    : contact,
                            ),
                        });

                    return (
                        <div
                            key={index}
                            className="overflow-hidden rounded-lg border border-(--puck-color-border)"
                        >
                            <div className="flex items-center gap-1 bg-(--puck-color-surface-subtle)/60 px-2 py-1.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setOpenColumn(open ? null : index)
                                    }
                                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                    aria-expanded={open}
                                >
                                    <ChevronDown
                                        size={13}
                                        className={`shrink-0 text-(--puck-color-text-muted) transition-transform ${
                                            open ? "rotate-180" : ""
                                        }`}
                                    />

                                    <span className="truncate text-xs font-semibold text-(--puck-color-text)">
                                        {column.title || `Колонка ${index + 1}`}
                                    </span>

                                    <span className="shrink-0 rounded-full bg-(--puck-color-surface) px-2 py-0.5 text-[10px] text-(--puck-color-text-secondary)">
                                        {COLUMN_TYPE_LABELS[column.type] ??
                                            column.type}
                                    </span>
                                </button>

                                <RowControls
                                    canUp={index > 0}
                                    canDown={index < columns.length - 1}
                                    onUp={() => moveColumn(index, -1)}
                                    onDown={() => moveColumn(index, 1)}
                                    onDuplicate={() => {
                                        patch({
                                            columns: [
                                                ...columns.slice(0, index + 1),
                                                cloneColumn(column),
                                                ...columns.slice(index + 1),
                                            ],
                                        });

                                        setOpenColumn(index + 1);
                                    }}
                                    onRemove={() => removeColumn(index)}
                                />
                            </div>

                            {open && (
                                <div className="space-y-3 border-t border-(--puck-color-border) p-2.5">
                                    <div className="grid grid-cols-2 gap-2">
                                        <Field label="Заголовок">
                                            <TextInput
                                                value={column.title ?? ""}
                                                onChange={(value) =>
                                                    updateColumn(index, {
                                                        title: value,
                                                    })
                                                }
                                                placeholder="Навигация"
                                                invalid={!column.title?.trim()}
                                            />
                                        </Field>

                                        <Field label="Тип колонки">
                                            <SelectInput
                                                value={column.type}
                                                onChange={(value) =>
                                                    updateColumn(index, {
                                                        type: value as Column["type"],
                                                    })
                                                }
                                                options={[
                                                    {
                                                        label: "Ссылки",
                                                        value: "links",
                                                    },
                                                    {
                                                        label: "Контакты",
                                                        value: "contacts",
                                                    },
                                                    {
                                                        label: "Поддержка",
                                                        value: "support",
                                                    },
                                                ]}
                                            />
                                        </Field>
                                    </div>

                                    {column.type === "links" && (
                                        <div className="space-y-2">
                                            {links.map((link, linkIndex) => (
                                                <ListRow
                                                    key={linkIndex}
                                                    title={
                                                        link.label ||
                                                        `Ссылка ${linkIndex + 1}`
                                                    }
                                                    warning={
                                                        !link.label?.trim() ||
                                                        !link.href?.trim()
                                                    }
                                                    controls={
                                                        <RowControls
                                                            canUp={
                                                                linkIndex > 0
                                                            }
                                                            canDown={
                                                                linkIndex <
                                                                links.length - 1
                                                            }
                                                            onUp={() =>
                                                                updateColumn(
                                                                    index,
                                                                    {
                                                                        links: moveItem(
                                                                            links,
                                                                            linkIndex,
                                                                            linkIndex -
                                                                                1,
                                                                        ),
                                                                    },
                                                                )
                                                            }
                                                            onDown={() =>
                                                                updateColumn(
                                                                    index,
                                                                    {
                                                                        links: moveItem(
                                                                            links,
                                                                            linkIndex,
                                                                            linkIndex +
                                                                                1,
                                                                        ),
                                                                    },
                                                                )
                                                            }
                                                            onRemove={() =>
                                                                updateColumn(
                                                                    index,
                                                                    {
                                                                        links: links.filter(
                                                                            (
                                                                                _,
                                                                                i,
                                                                            ) =>
                                                                                i !==
                                                                                linkIndex,
                                                                        ),
                                                                    },
                                                                )
                                                            }
                                                        />
                                                    }
                                                >
                                                    <TextInput
                                                        value={link.label ?? ""}
                                                        onChange={(value) =>
                                                            updateLink(
                                                                linkIndex,
                                                                {
                                                                    label: value,
                                                                },
                                                            )
                                                        }
                                                        placeholder="Название"
                                                        invalid={
                                                            !link.label?.trim()
                                                        }
                                                    />

                                                    <TextInput
                                                        value={link.href ?? ""}
                                                        onChange={(value) =>
                                                            updateLink(
                                                                linkIndex,
                                                                { href: value },
                                                            )
                                                        }
                                                        placeholder="/blog или https://…"
                                                        invalid={
                                                            !link.href?.trim()
                                                        }
                                                    />

                                                    <Toggle
                                                        checked={
                                                            link.external ??
                                                            false
                                                        }
                                                        onChange={(value) =>
                                                            updateLink(
                                                                linkIndex,
                                                                {
                                                                    external:
                                                                        value,
                                                                },
                                                            )
                                                        }
                                                        label="Внешняя ссылка"
                                                    />

                                                    {isExternalHref(
                                                        link.href ?? "",
                                                    ) &&
                                                        !link.external && (
                                                            <HintChip
                                                                onClick={() =>
                                                                    updateLink(
                                                                        linkIndex,
                                                                        {
                                                                            external: true,
                                                                        },
                                                                    )
                                                                }
                                                            >
                                                                Это внешняя
                                                                ссылка —
                                                                открывать в
                                                                новой вкладке?
                                                            </HintChip>
                                                        )}
                                                </ListRow>
                                            ))}

                                            <div className="flex gap-2">
                                                <div className="flex-1">
                                                    <AddButton
                                                        onClick={() =>
                                                            updateColumn(
                                                                index,
                                                                {
                                                                    links: [
                                                                        ...links,
                                                                        {
                                                                            label: "",
                                                                            href: "",
                                                                            external: false,
                                                                        },
                                                                    ],
                                                                },
                                                            )
                                                        }
                                                    >
                                                        Своя ссылка
                                                    </AddButton>
                                                </div>

                                                <select
                                                    value=""
                                                    onChange={(event) => {
                                                        const preset =
                                                            LINK_PRESETS.find(
                                                                (p) =>
                                                                    p.label ===
                                                                    event.target
                                                                        .value,
                                                            );

                                                        if (preset) {
                                                            updateColumn(
                                                                index,
                                                                {
                                                                    links: [
                                                                        ...links,
                                                                        {
                                                                            ...preset.item,
                                                                        },
                                                                    ],
                                                                },
                                                            );
                                                        }
                                                    }}
                                                    className="flex-1 rounded-lg border border-dashed border-(--puck-color-border) bg-(--puck-color-surface) px-2 py-2 text-xs font-medium text-(--puck-color-text-secondary) outline-none transition-colors hover:border-(--puck-color-interactive-active)"
                                                >
                                                    <option value="" disabled>
                                                        ＋ Готовая…
                                                    </option>

                                                    {LINK_PRESETS.map(
                                                        (preset) => (
                                                            <option
                                                                key={
                                                                    preset.label
                                                                }
                                                                value={
                                                                    preset.label
                                                                }
                                                            >
                                                                {preset.label}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </div>
                                        </div>
                                    )}

                                    {column.type === "contacts" && (
                                        <div className="space-y-2">
                                            {contacts.map(
                                                (contact, contactIndex) => {
                                                    const suggestion =
                                                        contactHrefSuggestion(
                                                            contact,
                                                        );

                                                    return (
                                                        <ListRow
                                                            key={contactIndex}
                                                            title={
                                                                contact.text ||
                                                                `Контакт ${contactIndex + 1}`
                                                            }
                                                            warning={
                                                                !contact.text?.trim()
                                                            }
                                                            controls={
                                                                <RowControls
                                                                    canUp={
                                                                        contactIndex >
                                                                        0
                                                                    }
                                                                    canDown={
                                                                        contactIndex <
                                                                        contacts.length -
                                                                            1
                                                                    }
                                                                    onUp={() =>
                                                                        updateColumn(
                                                                            index,
                                                                            {
                                                                                contacts:
                                                                                    moveItem(
                                                                                        contacts,
                                                                                        contactIndex,
                                                                                        contactIndex -
                                                                                            1,
                                                                                    ),
                                                                            },
                                                                        )
                                                                    }
                                                                    onDown={() =>
                                                                        updateColumn(
                                                                            index,
                                                                            {
                                                                                contacts:
                                                                                    moveItem(
                                                                                        contacts,
                                                                                        contactIndex,
                                                                                        contactIndex +
                                                                                            1,
                                                                                    ),
                                                                            },
                                                                        )
                                                                    }
                                                                    onRemove={() =>
                                                                        updateColumn(
                                                                            index,
                                                                            {
                                                                                contacts:
                                                                                    contacts.filter(
                                                                                        (
                                                                                            _,
                                                                                            i,
                                                                                        ) =>
                                                                                            i !==
                                                                                            contactIndex,
                                                                                    ),
                                                                            },
                                                                        )
                                                                    }
                                                                />
                                                            }
                                                        >
                                                            <SelectInput
                                                                value={
                                                                    contact.icon
                                                                }
                                                                onChange={(
                                                                    value,
                                                                ) =>
                                                                    updateContact(
                                                                        contactIndex,
                                                                        {
                                                                            icon: value as FooterContact["icon"],
                                                                        },
                                                                    )
                                                                }
                                                                options={[
                                                                    {
                                                                        label: "📞 Телефон",
                                                                        value: "phone",
                                                                    },
                                                                    {
                                                                        label: "✉️ Email",
                                                                        value: "mail",
                                                                    },
                                                                    {
                                                                        label: "📍 Адрес",
                                                                        value: "map-pin",
                                                                    },
                                                                    {
                                                                        label: "👤 Пользователь",
                                                                        value: "user",
                                                                    },
                                                                ]}
                                                            />

                                                            <TextInput
                                                                value={
                                                                    contact.text ??
                                                                    ""
                                                                }
                                                                onChange={(
                                                                    value,
                                                                ) =>
                                                                    updateContact(
                                                                        contactIndex,
                                                                        {
                                                                            text: value,
                                                                        },
                                                                    )
                                                                }
                                                                placeholder="+375 (29) 000-00-00"
                                                                invalid={
                                                                    !contact.text?.trim()
                                                                }
                                                            />

                                                            <TextInput
                                                                value={
                                                                    contact.href ??
                                                                    ""
                                                                }
                                                                onChange={(
                                                                    value,
                                                                ) =>
                                                                    updateContact(
                                                                        contactIndex,
                                                                        {
                                                                            href: value,
                                                                        },
                                                                    )
                                                                }
                                                                placeholder="tel: / mailto: / ссылка (необязательно)"
                                                            />

                                                            {suggestion && (
                                                                <HintChip
                                                                    onClick={() =>
                                                                        updateContact(
                                                                            contactIndex,
                                                                            {
                                                                                href: suggestion,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    Подставить{" "}
                                                                    {suggestion}
                                                                </HintChip>
                                                            )}
                                                        </ListRow>
                                                    );
                                                },
                                            )}

                                            <AddButton
                                                onClick={() =>
                                                    updateColumn(index, {
                                                        contacts: [
                                                            ...contacts,
                                                            {
                                                                icon: "phone",
                                                                text: "",
                                                                href: "",
                                                            },
                                                        ],
                                                    })
                                                }
                                            >
                                                Добавить контакт
                                            </AddButton>
                                        </div>
                                    )}

                                    {column.type === "support" && (
                                        <div className="space-y-3">
                                            <Toggle
                                                checked={
                                                    support.enabled ?? false
                                                }
                                                onChange={(value) =>
                                                    updateColumn(index, {
                                                        support: {
                                                            ...support,
                                                            enabled: value,
                                                        },
                                                    })
                                                }
                                                label="Показывать блок поддержки"
                                            />

                                            <div
                                                className={
                                                    support.enabled
                                                        ? "space-y-3"
                                                        : "pointer-events-none space-y-3 opacity-40"
                                                }
                                            >
                                                <Field label="Текст">
                                                    <TextArea
                                                        value={
                                                            support.text ?? ""
                                                        }
                                                        onChange={(value) =>
                                                            updateColumn(
                                                                index,
                                                                {
                                                                    support: {
                                                                        ...support,
                                                                        text: value,
                                                                    },
                                                                },
                                                            )
                                                        }
                                                        rows={2}
                                                        placeholder="Нужна помощь? Оставьте заявку…"
                                                    />
                                                </Field>

                                                <div className="grid grid-cols-2 gap-2">
                                                    <Field label="Текст кнопки">
                                                        <TextInput
                                                            value={
                                                                support.button_label ??
                                                                ""
                                                            }
                                                            onChange={(value) =>
                                                                updateColumn(
                                                                    index,
                                                                    {
                                                                        support:
                                                                            {
                                                                                ...support,
                                                                                button_label:
                                                                                    value,
                                                                            },
                                                                    },
                                                                )
                                                            }
                                                            placeholder="ТЕХПОДДЕРЖКА"
                                                        />
                                                    </Field>

                                                    <Field label="Ссылка кнопки">
                                                        <TextInput
                                                            value={
                                                                support.button_href ??
                                                                ""
                                                            }
                                                            onChange={(value) =>
                                                                updateColumn(
                                                                    index,
                                                                    {
                                                                        support:
                                                                            {
                                                                                ...support,
                                                                                button_href:
                                                                                    value,
                                                                            },
                                                                    },
                                                                )
                                                            }
                                                            placeholder="https://help.motit.by"
                                                        />
                                                    </Field>
                                                </div>

                                                <Toggle
                                                    checked={
                                                        support.button_icon ??
                                                        false
                                                    }
                                                    onChange={(value) =>
                                                        updateColumn(index, {
                                                            support: {
                                                                ...support,
                                                                button_icon:
                                                                    value,
                                                            },
                                                        })
                                                    }
                                                    label="Иконка наушников на кнопке"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}

                <AddButton
                    onClick={() => {
                        patch({
                            columns: [
                                ...columns,
                                {
                                    title: "",
                                    type: "links",
                                    links: [],
                                    contacts: [],
                                    support: emptySupport(),
                                },
                            ],
                        });

                        setOpenColumn(columns.length);
                    }}
                >
                    Добавить колонку
                </AddButton>
            </Section>

            <Section
                icon={<ArrowUpCircle size={14} />}
                title="Кнопка «Наверх»"
                defaultOpen={false}
            >
                <Toggle
                    checked={props.showBackToTop === true}
                    onChange={(value) => patch({ showBackToTop: value })}
                    label="Показывать плавающую кнопку"
                />

                <div
                    className={
                        props.showBackToTop
                            ? "space-y-3"
                            : "pointer-events-none space-y-3 opacity-40"
                    }
                >
                    <Field label="Размер кнопки">
                        <RangeInput
                            value={props.backToTopSize ?? 48}
                            onChange={(value) =>
                                patch({ backToTopSize: value })
                            }
                            min={32}
                            max={80}
                            suffix="px"
                        />
                    </Field>

                    <Field label="Положение на экране">
                        <SelectInput
                            value={props.backToTopPosition ?? "bottom-right"}
                            onChange={(value) =>
                                patch({
                                    backToTopPosition: value as
                                        | "bottom-right"
                                        | "bottom-left"
                                        | "top-right"
                                        | "top-left",
                                })
                            }
                            options={[
                                {
                                    label: "Правый нижний угол",
                                    value: "bottom-right",
                                },
                                {
                                    label: "Левый нижний угол",
                                    value: "bottom-left",
                                },
                                {
                                    label: "Правый верхний угол",
                                    value: "top-right",
                                },
                                {
                                    label: "Левый верхний угол",
                                    value: "top-left",
                                },
                            ]}
                        />
                    </Field>

                    <Field label="Отступ от края по горизонтали">
                        <RangeInput
                            value={props.backToTopOffsetX ?? 24}
                            onChange={(value) =>
                                patch({ backToTopOffsetX: value })
                            }
                            min={0}
                            max={120}
                            suffix="px"
                        />
                    </Field>

                    <Field label="Отступ от края по вертикали">
                        <RangeInput
                            value={props.backToTopOffsetY ?? 24}
                            onChange={(value) =>
                                patch({ backToTopOffsetY: value })
                            }
                            min={0}
                            max={120}
                            suffix="px"
                        />
                    </Field>

                    <p className="text-[11px] leading-relaxed text-(--puck-color-text-muted)">
                        Кнопка круглая и закреплена поверх страницы. В редакторе
                        видна всегда, на сайте появляется после прокрутки вниз
                        (~100 px).
                    </p>
                </div>
            </Section>

            <Section
                icon={<TextCursorInput size={14} />}
                title="Нижняя строка"
                defaultOpen={false}
            >
                <Field
                    label="Копирайт"
                    hint={
                        <button
                            type="button"
                            onClick={insertYear}
                            className="text-[11px] text-(--puck-color-interactive-active) hover:underline"
                        >
                            Обновить год до {new Date().getFullYear()}
                        </button>
                    }
                >
                    <TextInput
                        value={props.copyright ?? ""}
                        onChange={(value) => patch({ copyright: value })}
                        placeholder="© 2026 МОТИТ. Все права защищены."
                    />
                </Field>

                <Field label="Подпись справа">
                    <TextInput
                        value={props.credit ?? ""}
                        onChange={(value) => patch({ credit: value })}
                        placeholder="Разработано в МОТИТ"
                    />
                </Field>
            </Section>
        </div>
    );
}

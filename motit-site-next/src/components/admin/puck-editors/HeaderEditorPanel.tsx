"use client";

// Панель редактирования шапки. Формат данных совпадает с headerConfig:
// меняются только props компонента Header через dispatch Puck.

import {
    Image as ImageIcon,
    Menu,
    MousePointerClick,
    ExternalLink,
    Palette,
} from "lucide-react";
import type { HeaderBlockProps } from "@/components/puck/HeaderBlock";
import { ImageUploadInput } from "@/components/puck/ImageUploadField";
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
    TextInput,
    Toggle,
    moveItem,
    useBlockEditor,
} from "./editor-ui";

type NavItem = HeaderBlockProps["nav"][number];

const NAV_PRESETS: Array<{ label: string; item: NavItem }> = [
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
        label: "Поддержка (с иконкой)",
        item: {
            label: "Поддержка",
            href: "https://help.motit.by",
            external: true,
            icon: "headphones",
        },
    },
];

const isExternalHref = (href: string) => {
    const value = href.trim();

    return /^(https?:\/\/|mailto:|tel:)/i.test(value);
};

function HeaderStylePreview({
    kind,
}: {
    kind: "classic" | "floating" | "minimal";
}) {
    const bar = (
        <div className="flex items-center justify-between gap-1 px-1.5 py-1">
            <div className="h-2 w-6 rounded-sm bg-(--puck-color-interactive-active)" />
            <div className="flex gap-1">
                <div className="h-1 w-4 rounded-full bg-(--puck-color-text-muted)" />
                <div className="h-1 w-4 rounded-full bg-(--puck-color-text-muted)" />
                <div className="h-1.5 w-5 rounded-sm bg-(--puck-color-interactive-active)/60" />
            </div>
        </div>
    );

    if (kind === "floating") {
        return (
            <div className="px-1 pt-1">
                <div className="rounded-md border border-(--puck-color-border) bg-(--puck-color-surface) shadow-sm">
                    {bar}
                </div>
            </div>
        );
    }

    if (kind === "minimal") {
        return (
            <div className="border-b border-(--puck-color-border) bg-(--puck-color-surface) py-0.5">
                {bar}
            </div>
        );
    }

    return (
        <div className="border-b border-(--puck-color-border) bg-(--puck-color-surface) py-1">
            {bar}
        </div>
    );
}

export function HeaderEditorPanel() {
    const { props, patch, exists } = useBlockEditor<HeaderBlockProps>("Header");

    if (!exists) {
        return (
            <div className="p-4 text-sm text-(--puck-color-text-muted)">
                Блок шапки не найден на странице.
            </div>
        );
    }

    const nav = props.nav ?? [];

    const updateNav = (index: number, partial: Partial<NavItem>) => {
        patch({
            nav: nav.map((item, i) =>
                i === index ? { ...item, ...partial } : item,
            ),
        });
    };

    const navIssues = nav.filter(
        (item) => !item.label?.trim() || !item.href?.trim(),
    ).length;

    const ctaEnabled = props.ctaEnabled ?? false;

    return (
        <div className="space-y-3 p-3">
            <Section icon={<Palette size={14} />} title="Стиль шапки">
                <div className="flex gap-2">
                    <StyleCard
                        title="Классика"
                        description="Полоса на всю ширину, как сейчас"
                        selected={(props.variant ?? "classic") === "classic"}
                        onClick={() => patch({ variant: "classic" })}
                        preview={<HeaderStylePreview kind="classic" />}
                    />

                    <StyleCard
                        title="Парящая"
                        description="Скруглённая карточка с тенью и отступами"
                        selected={props.variant === "floating"}
                        onClick={() => patch({ variant: "floating" })}
                        preview={<HeaderStylePreview kind="floating" />}
                    />

                    <StyleCard
                        title="Минимал"
                        description="Тонкая полоса, компактный логотип"
                        selected={props.variant === "minimal"}
                        onClick={() => patch({ variant: "minimal" })}
                        preview={<HeaderStylePreview kind="minimal" />}
                    />
                </div>

                <Field
                    label="Высота логотипа"
                    hint={
                        <button
                            type="button"
                            onClick={() => patch({ logoHeight: undefined })}
                            className="text-[11px] text-(--puck-color-interactive-active) hover:underline"
                        >
                            Авто
                        </button>
                    }
                >
                    <RangeInput
                        value={props.logoHeight ?? 48}
                        onChange={(value) => patch({ logoHeight: value })}
                        min={24}
                        max={72}
                        suffix="px"
                    />
                </Field>

                <Toggle
                    checked={props.sticky !== false}
                    onChange={(value) => patch({ sticky: value })}
                    label="Прилипать к верху при прокрутке"
                />

                <Field label="Стиль кнопки CTA">
                    <SelectInput
                        value={props.ctaStyle ?? "solid"}
                        onChange={(value) =>
                            patch({ ctaStyle: value as "solid" | "outline" })
                        }
                        options={[
                            { label: "Залитая акцентом", value: "solid" },
                            { label: "Контурная", value: "outline" },
                        ]}
                    />
                </Field>
            </Section>

            <Section icon={<ImageIcon size={14} />} title="Логотип">
                <Field label="Текст (если нет картинки)">
                    <TextInput
                        value={props.logoText ?? ""}
                        onChange={(value) => patch({ logoText: value })}
                        placeholder="МОТИТ"
                    />
                </Field>

                <Field label="Ссылка при клике на логотип">
                    <TextInput
                        value={props.logoHref ?? ""}
                        onChange={(value) => patch({ logoHref: value })}
                        placeholder="/"
                    />
                </Field>

                <div className="grid grid-cols-2 gap-2">
                    <Field label="Для светлой темы">
                        <div className="rounded-lg border border-(--puck-color-border) bg-white p-2">
                            <ImageUploadInput
                                value={props.logoLightUrl ?? null}
                                onChange={(value) =>
                                    patch({ logoLightUrl: value })
                                }
                            />
                        </div>
                    </Field>

                    <Field label="Для тёмной темы">
                        <div className="rounded-lg border border-(--puck-color-border) bg-[#060b09] p-2">
                            <ImageUploadInput
                                value={props.logoDarkUrl ?? null}
                                onChange={(value) =>
                                    patch({ logoDarkUrl: value })
                                }
                            />
                        </div>
                    </Field>
                </div>

                <p className="text-[11px] leading-relaxed text-(--puck-color-text-muted)">
                    Светлый логотип показывается на тёмном фоне и наоборот.
                    Превью слева подсвечено соответствующим фоном, чтобы было
                    видно контраст.
                </p>
            </Section>

            <Section
                icon={<Menu size={14} />}
                title="Меню"
                badge={<CountBadge count={navIssues} />}
            >
                {nav.length === 0 && (
                    <p className="text-xs text-(--puck-color-text-muted)">
                        Пунктов пока нет — добавьте вручную или выберите
                        готовый.
                    </p>
                )}

                {nav.map((item, index) => {
                    const warning = !item.label?.trim() || !item.href?.trim();

                    const suggestExternal =
                        isExternalHref(item.href ?? "") && !item.external;

                    const suggestInternal =
                        !isExternalHref(item.href ?? "") && item.external;

                    return (
                        <ListRow
                            key={index}
                            title={item.label || `Пункт ${index + 1}`}
                            warning={warning}
                            controls={
                                <RowControls
                                    canUp={index > 0}
                                    canDown={index < nav.length - 1}
                                    onUp={() =>
                                        patch({
                                            nav: moveItem(
                                                nav,
                                                index,
                                                index - 1,
                                            ),
                                        })
                                    }
                                    onDown={() =>
                                        patch({
                                            nav: moveItem(
                                                nav,
                                                index,
                                                index + 1,
                                            ),
                                        })
                                    }
                                    onDuplicate={() =>
                                        patch({
                                            nav: [
                                                ...nav.slice(0, index + 1),
                                                { ...item },
                                                ...nav.slice(index + 1),
                                            ],
                                        })
                                    }
                                    onRemove={() =>
                                        patch({
                                            nav: nav.filter(
                                                (_, i) => i !== index,
                                            ),
                                        })
                                    }
                                />
                            }
                        >
                            <TextInput
                                value={item.label ?? ""}
                                onChange={(value) =>
                                    updateNav(index, { label: value })
                                }
                                placeholder="Название"
                                invalid={!item.label?.trim()}
                            />

                            <TextInput
                                value={item.href ?? ""}
                                onChange={(value) =>
                                    updateNav(index, { href: value })
                                }
                                placeholder="/blog или https://…"
                                invalid={!item.href?.trim()}
                            />

                            <div className="flex items-center gap-2">
                                <div className="flex-1">
                                    <SelectInput
                                        value={item.icon ?? ""}
                                        onChange={(value) =>
                                            updateNav(index, { icon: value })
                                        }
                                        options={[
                                            { label: "Без иконки", value: "" },
                                            {
                                                label: "🎧 Поддержка",
                                                value: "headphones",
                                            },
                                        ]}
                                    />
                                </div>

                                <div className="w-32">
                                    <Toggle
                                        checked={item.external ?? false}
                                        onChange={(value) =>
                                            updateNav(index, {
                                                external: value,
                                            })
                                        }
                                        label="Внешняя"
                                    />
                                </div>
                            </div>

                            {suggestExternal && (
                                <HintChip
                                    onClick={() =>
                                        updateNav(index, { external: true })
                                    }
                                >
                                    <ExternalLink
                                        size={10}
                                        className="mr-1 inline"
                                    />
                                    Это внешняя ссылка — открывать в новой
                                    вкладке?
                                </HintChip>
                            )}

                            {suggestInternal && (
                                <HintChip
                                    onClick={() =>
                                        updateNav(index, { external: false })
                                    }
                                >
                                    Ссылка ведёт на этот сайт — выключить
                                    «Внешняя»?
                                </HintChip>
                            )}
                        </ListRow>
                    );
                })}

                <div className="flex gap-2">
                    <div className="flex-1">
                        <AddButton
                            onClick={() =>
                                patch({
                                    nav: [
                                        ...nav,
                                        {
                                            label: "",
                                            href: "",
                                            external: false,
                                            icon: "",
                                        },
                                    ],
                                })
                            }
                        >
                            Свой пункт
                        </AddButton>
                    </div>

                    <select
                        value=""
                        onChange={(event) => {
                            const preset = NAV_PRESETS.find(
                                (p) => p.label === event.target.value,
                            );

                            if (preset) {
                                patch({
                                    nav: [...nav, { ...preset.item }],
                                });
                            }
                        }}
                        className="flex-1 rounded-lg border border-dashed border-(--puck-color-border) bg-(--puck-color-surface) px-2 py-2 text-xs font-medium text-(--puck-color-text-secondary) outline-none transition-colors hover:border-(--puck-color-interactive-active)"
                    >
                        <option value="" disabled>
                            ＋ Готовый пункт…
                        </option>

                        {NAV_PRESETS.map((preset) => (
                            <option key={preset.label} value={preset.label}>
                                {preset.label}
                            </option>
                        ))}
                    </select>
                </div>
            </Section>

            <Section
                icon={<MousePointerClick size={14} />}
                title="Кнопка действия (CTA)"
            >
                <Toggle
                    checked={ctaEnabled}
                    onChange={(value) => patch({ ctaEnabled: value })}
                    label="Показывать кнопку в шапке"
                />

                <div
                    className={
                        ctaEnabled
                            ? "space-y-3"
                            : "pointer-events-none space-y-3 opacity-40"
                    }
                    aria-hidden={!ctaEnabled}
                >
                    <Field label="Текст кнопки">
                        <TextInput
                            value={props.ctaLabel ?? ""}
                            onChange={(value) => patch({ ctaLabel: value })}
                            placeholder="СВЯЗАТЬСЯ"
                        />
                    </Field>

                    <Field label="Ссылка кнопки">
                        <TextInput
                            value={props.ctaHref ?? ""}
                            onChange={(value) => patch({ ctaHref: value })}
                            placeholder="/#contact"
                        />
                    </Field>
                </div>
            </Section>
        </div>
    );
}

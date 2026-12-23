"use client";

import * as React from "react";
import type { CustomField } from "@puckeditor/core";
import {
    Plus,
    Trash2,
    Check,
    ChevronsUpDown,
    Globe,
    Sparkles,
} from "lucide-react";

import { CUSTOM_SOCIAL_VALUE, type SocialOption } from "@/lib/social-options";

import { ImageUploadInput } from "@/components/puck/ImageUploadField";

import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";

import { cn } from "@/lib/utils";

export type FooterSocialItem = {
    name: string;
    href: string;
    customName?: string;
    customIcon?: string;
    icon?: string;
};

export type PlatformOption = {
    label: string;
    value: string;
    icon?: string;
};

type PuckPopoverSelectProps = {
    value: string;
    options: PlatformOption[];
    placeholder?: string;
    onChange: (value: string) => void;
    disabled?: boolean;
};

const fieldInputClass = cn(
    "h-10 w-full rounded-lg border",
    "border-(--puck-color-border)",
    "bg-(--puck-color-surface-subtle) px-3 text-sm",
    "text-(--puck-color-text)",
    "outline-none transition",
    "placeholder:text-(--puck-color-text-muted)",
    "focus-visible:border-(--puck-color-interactive)",
    "focus-visible:ring-2 focus-visible:ring-(--puck-color-interactive)/20",
    "disabled:cursor-not-allowed disabled:opacity-50",
);

const fieldLabelClass =
    "mb-1.5 block text-xs font-medium text-(--puck-color-text-secondary)";

function PlatformIcon({
    src,
    className,
}: {
    src?: string;
    className?: string;
}) {
    const [failed, setFailed] = React.useState(false);
    const [previousSrc, setPreviousSrc] = React.useState(src);

    if (src !== previousSrc) {
        setPreviousSrc(src);
        setFailed(false);
    }

    if (src && !failed) {
        return (
            <img
                src={src}
                alt=""
                aria-hidden="true"
                className={cn(
                    "size-5 shrink-0 rounded object-contain",
                    className,
                )}
                onError={() => setFailed(true)}
            />
        );
    }

    return (
        <Globe
            size={16}
            aria-hidden="true"
            className={cn("shrink-0 text-(--puck-color-text-muted)", className)}
        />
    );
}

export function PuckPopoverSelect({
    value,
    options,
    placeholder = "Выберите значение",
    onChange,
    disabled = false,
}: PuckPopoverSelectProps) {
    const [open, setOpen] = React.useState(false);

    const selectedOption = options.find((option) => option.value === value);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <button
                    type="button"
                    disabled={disabled}
                    aria-haspopup="listbox"
                    aria-expanded={open}
                    className={cn(
                        "flex h-10 w-full items-center justify-between gap-3",
                        "rounded-lg border border-(--puck-color-border)",
                        "bg-(--puck-color-surface-subtle) px-3",
                        "text-left text-sm text-(--puck-color-text)",
                        "outline-none transition-colors",
                        "hover:bg-(--puck-color-interactive-soft)",
                        "focus-visible:ring-2 focus-visible:ring-(--puck-color-focus-ring)",
                        "disabled:cursor-not-allowed disabled:opacity-50",
                    )}
                >
                    <span className="flex min-w-0 items-center gap-2">
                        {selectedOption && (
                            <PlatformIcon src={selectedOption.icon} />
                        )}

                        <span
                            className={cn(
                                "truncate",
                                !selectedOption &&
                                    "text-(--puck-color-text-muted)",
                            )}
                        >
                            {selectedOption?.label ?? placeholder}
                        </span>
                    </span>

                    <ChevronsUpDown
                        size={15}
                        className="shrink-0 text-(--puck-color-text-muted)"
                    />
                </button>
            </PopoverTrigger>

            <PopoverContent
                align="start"
                side="bottom"
                sideOffset={5}
                collisionPadding={8}
                className={cn(
                    "z-[9999] w-[var(--radix-popover-trigger-width)]",
                    "min-w-[180px] overflow-hidden rounded-xl",
                    "border border-(--puck-color-border)",
                    "bg-(--puck-color-surface) p-1.5 shadow-xl",
                    "text-(--puck-color-text)",
                )}
            >
                <div
                    role="listbox"
                    aria-label={placeholder}
                    className="max-h-64 overflow-y-auto overscroll-contain"
                >
                    {options.length === 0 ? (
                        <p className="px-3 py-5 text-center text-xs text-(--puck-color-text-muted)">
                            Нет доступных вариантов
                        </p>
                    ) : (
                        options.map((option) => {
                            const selected = value === option.value;

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => {
                                        onChange(option.value);
                                        setOpen(false);
                                    }}
                                    className={cn(
                                        "flex w-full items-center gap-2.5",
                                        "rounded-lg px-3 py-2.5",
                                        "text-left text-sm transition-colors",
                                        "text-(--puck-color-text)",
                                        "hover:bg-(--puck-color-interactive-soft)",
                                        selected &&
                                            "bg-(--puck-color-interactive-subtle) font-medium",
                                    )}
                                >
                                    <PlatformIcon src={option.icon} />

                                    <span className="min-w-0 flex-1 truncate">
                                        {option.label}
                                    </span>

                                    {selected && (
                                        <Check
                                            size={15}
                                            className="shrink-0 text-(--puck-color-interactive)"
                                        />
                                    )}
                                </button>
                            );
                        })
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}

type SocialFieldContentProps = {
    value: FooterSocialItem[];
    onChange: (value: FooterSocialItem[]) => void;
    availableOptions: SocialOption[];
    selectOptions: PlatformOption[];
};

function SocialFieldContent({
    value,
    onChange,
    availableOptions,
    selectOptions,
}: SocialFieldContentProps) {
    const updateItem = (index: number, partial: Partial<FooterSocialItem>) => {
        onChange(
            value.map((item, currentIndex) =>
                currentIndex === index ? { ...item, ...partial } : item,
            ),
        );
    };

    const addItem = () => {
        const usedPlatforms = new Set(
            value
                .filter((item) => item.name !== CUSTOM_SOCIAL_VALUE)
                .map((item) => item.name),
        );

        const nextPlatform = availableOptions.find(
            (option) => !usedPlatforms.has(option.value),
        );

        onChange([
            ...value,
            {
                name: nextPlatform?.value ?? CUSTOM_SOCIAL_VALUE,
                href: "",
                ...(nextPlatform
                    ? { icon: nextPlatform.icon }
                    : {
                          customName: "",
                          customIcon: "",
                      }),
            },
        ]);
    };

    const removeItem = (index: number) => {
        onChange(value.filter((_, currentIndex) => currentIndex !== index));
    };

    const getPlatformLabel = (item: FooterSocialItem) => {
        if (item.name === CUSTOM_SOCIAL_VALUE) {
            return item.customName?.trim() || "Своя соцсеть";
        }

        return (
            availableOptions.find((option) => option.value === item.name)
                ?.label ?? item.name
        );
    };

    return (
        <div className="space-y-3">
            {value.length === 0 ? (
                <div
                    className={cn(
                        "rounded-xl border border-dashed",
                        "border-(--puck-color-border)",
                        "bg-(--puck-color-surface-muted)",
                        "px-4 py-7 text-center",
                    )}
                >
                    <Globe
                        size={22}
                        className="mx-auto mb-2 text-(--puck-color-text-muted)"
                    />

                    <p className="text-xs font-medium text-(--puck-color-text)">
                        Социальные сети не добавлены
                    </p>

                    <p className="mt-1 text-[11px] text-(--puck-color-text-muted)">
                        Добавьте платформу, чтобы она появилась в футере.
                    </p>
                </div>
            ) : (
                value.map((item, index) => {
                    const isCustom = item.name === CUSTOM_SOCIAL_VALUE;

                    const selectedPlatform = availableOptions.find(
                        (option) => option.value === item.name,
                    );

                    const previewIcon = isCustom
                        ? item.customIcon
                        : (selectedPlatform?.icon ?? item.icon);

                    return (
                        <article
                            key={`${item.name}-${index}`}
                            className={cn(
                                "overflow-visible rounded-xl border",
                                "border-(--puck-color-border)",
                                "bg-(--puck-color-surface)",
                            )}
                        >
                            <div className="flex items-center gap-2.5 p-3">
                                <div
                                    className={cn(
                                        "flex size-9 shrink-0 items-center justify-center",
                                        "overflow-hidden rounded-lg",
                                        "bg-(--puck-color-surface-subtle)",
                                    )}
                                >
                                    {isCustom ? (
                                        previewIcon ? (
                                            <PlatformIcon src={previewIcon} />
                                        ) : (
                                            <Sparkles
                                                size={15}
                                                className="text-(--puck-color-text-muted)"
                                            />
                                        )
                                    ) : (
                                        <PlatformIcon src={previewIcon} />
                                    )}
                                </div>

                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-(--puck-color-text)">
                                        {getPlatformLabel(item)}
                                    </p>

                                    <p className="mt-0.5 text-[10px] text-(--puck-color-text-muted)">
                                        Социальная платформа #{index + 1}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => removeItem(index)}
                                    title="Удалить соцсеть"
                                    aria-label={`Удалить ${getPlatformLabel(item)}`}
                                    className={cn(
                                        "flex size-8 shrink-0 items-center justify-center",
                                        "rounded-lg text-(--puck-color-text-muted)",
                                        "transition-colors hover:bg-red-500/10",
                                        "hover:text-red-500",
                                    )}
                                >
                                    <Trash2 size={15} />
                                </button>
                            </div>

                            <div className="border-t border-(--puck-color-border) p-3">
                                <div className="space-y-3">
                                    <div>
                                        <label className={fieldLabelClass}>
                                            Социальная платформа
                                        </label>

                                        <PuckPopoverSelect
                                            value={item.name}
                                            options={selectOptions}
                                            placeholder="Выберите соцсеть"
                                            onChange={(name) => {
                                                const selected =
                                                    availableOptions.find(
                                                        (option) =>
                                                            option.value ===
                                                            name,
                                                    );

                                                updateItem(index, {
                                                    name,
                                                    icon: selected?.icon,
                                                    ...(name ===
                                                    CUSTOM_SOCIAL_VALUE
                                                        ? {
                                                              customName:
                                                                  item.customName ??
                                                                  "",
                                                              customIcon:
                                                                  item.customIcon ??
                                                                  "",
                                                          }
                                                        : {
                                                              customName:
                                                                  undefined,
                                                              customIcon:
                                                                  undefined,
                                                          }),
                                                });
                                            }}
                                        />
                                    </div>

                                    {isCustom && (
                                        <>
                                            <div>
                                                <label
                                                    className={fieldLabelClass}
                                                >
                                                    Название соцсети
                                                </label>

                                                <input
                                                    type="text"
                                                    value={
                                                        item.customName ?? ""
                                                    }
                                                    onChange={(event) =>
                                                        updateItem(index, {
                                                            customName:
                                                                event.target
                                                                    .value,
                                                        })
                                                    }
                                                    placeholder="Например, Discord"
                                                    className={fieldInputClass}
                                                />
                                            </div>

                                            <div>
                                                <label
                                                    className={fieldLabelClass}
                                                >
                                                    Иконка соцсети
                                                </label>

                                                <ImageUploadInput
                                                    value={
                                                        item.customIcon ?? ""
                                                    }
                                                    onChange={(customIcon) =>
                                                        updateItem(index, {
                                                            customIcon,
                                                        })
                                                    }
                                                    accept="image/svg+xml,image/png,image/webp"
                                                    placeholder="Загрузить иконку"
                                                />
                                            </div>
                                        </>
                                    )}

                                    <div>
                                        <label className={fieldLabelClass}>
                                            Ссылка
                                        </label>

                                        <input
                                            type="url"
                                            value={item.href ?? ""}
                                            onChange={(event) =>
                                                updateItem(index, {
                                                    href: event.target.value,
                                                })
                                            }
                                            placeholder="https://..."
                                            className={fieldInputClass}
                                        />
                                    </div>
                                </div>
                            </div>
                        </article>
                    );
                })
            )}

            <button
                type="button"
                onClick={addItem}
                className={cn(
                    "flex w-full items-center justify-center gap-2",
                    "rounded-xl border border-dashed",
                    "border-(--puck-color-border)",
                    "px-3 py-3 text-xs font-medium",
                    "text-(--puck-color-text-secondary)",
                    "transition-colors",
                    "hover:border-(--puck-color-interactive)",
                    "hover:bg-(--puck-color-interactive-soft)",
                    "hover:text-(--puck-color-interactive)",
                )}
            >
                <Plus size={15} />
                Добавить соцсеть
            </button>
        </div>
    );
}

export function createSocialField(
    options: SocialOption[],
): CustomField<FooterSocialItem[]> {
    const availableOptions = options.filter(
        (option) => option.value !== CUSTOM_SOCIAL_VALUE,
    );

    const selectOptions: PlatformOption[] = [
        ...availableOptions.map((option) => ({
            label: option.label,
            value: option.value,
            icon: option.icon,
        })),
        {
            label: "Другая сеть…",
            value: CUSTOM_SOCIAL_VALUE,
        },
    ];

    return {
        type: "custom",
        label: "Социальные сети",
        render: ({ value, onChange }) => (
            <SocialFieldContent
                value={Array.isArray(value) ? value : []}
                onChange={onChange}
                availableOptions={availableOptions}
                selectOptions={selectOptions}
            />
        ),
    };
}

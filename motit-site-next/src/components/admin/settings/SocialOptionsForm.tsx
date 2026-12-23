"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
    Plus,
    X,
    AlertCircle,
    CheckCircle2,
    Globe,
    Link2,
    Trash2,
    Save,
    Loader2,
    Layers3,
    RotateCcw,
    Lock,
} from "lucide-react";

import { updateSocialOptions } from "@/app/(admin)/admin/settings/actions";
import { ImageUploadInput } from "@/components/puck/ImageUploadField";
import { DEFAULT_SOCIAL_OPTIONS } from "@/lib/social-options";

type Option = {
    label: string;
    value: string;
    icon?: string;
};

const RESERVED_VALUE = "__custom__";

const defaultValues = new Set(
    DEFAULT_SOCIAL_OPTIONS.map((option) => option.value),
);

const inputCls = [
    "h-10 w-full rounded-xl border border-(--border)",
    "bg-(--bg-primary) px-3 text-sm text-(--text-primary)",
    "placeholder:text-(--text-muted) outline-none transition",
    "focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15",
    "disabled:cursor-not-allowed disabled:opacity-50",
].join(" ");

const labelCls = "mb-1.5 block text-xs font-medium text-(--text-secondary)";

function normalizeKey(value: string) {
    return value.trim().toLowerCase().replace(/\s+/g, "-");
}

function getNetworkWord(count: number) {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod100 >= 11 && mod100 <= 14) return "сетей";
    if (mod10 === 1) return "сеть";
    if (mod10 >= 2 && mod10 <= 4) return "сети";

    return "сетей";
}

function SocialIconPreview({ src }: { src?: string }) {
    const [failed, setFailed] = useState(false);
    const [previousSrc, setPreviousSrc] = useState(src);

    if (src !== previousSrc) {
        setPreviousSrc(src);
        setFailed(false);
    }

    return (
        <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-(--border) bg-(--bg-secondary)">
            {src && !failed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={src}
                    alt=""
                    className="size-6 object-contain"
                    onError={() => setFailed(true)}
                />
            ) : (
                <Globe size={19} className="text-(--text-muted)" />
            )}
        </div>
    );
}

function Field({
    label,
    required,
    hint,
    children,
}: {
    label: string;
    required?: boolean;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="min-w-0">
            <label className={labelCls}>
                {label}
                {required && <span className="ml-1 text-red-400">*</span>}
            </label>
            {children}
            {hint && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-(--text-muted)">
                    {hint}
                </p>
            )}
        </div>
    );
}

function Notice({
    type,
    message,
    onClose,
}: {
    type: "error" | "success";
    message: string;
    onClose?: () => void;
}) {
    const isError = type === "error";

    return (
        <div
            role={isError ? "alert" : "status"}
            className={[
                "flex items-start gap-3 rounded-xl border p-3.5",
                isError
                    ? "border-red-500/25 bg-red-500/5"
                    : "border-emerald-500/25 bg-emerald-500/5",
            ].join(" ")}
        >
            {isError ? (
                <AlertCircle
                    size={18}
                    className="mt-0.5 shrink-0 text-red-400"
                />
            ) : (
                <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0 text-emerald-500"
                />
            )}

            <p
                className={[
                    "min-w-0 flex-1 text-sm",
                    isError ? "text-red-400" : "text-emerald-500",
                ].join(" ")}
            >
                {message}
            </p>

            {onClose && (
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Закрыть сообщение"
                    className="shrink-0 rounded-lg p-1 text-red-400/70 transition hover:bg-red-500/10 hover:text-red-400"
                >
                    <X size={15} />
                </button>
            )}
        </div>
    );
}

export function SocialOptionsForm({
    siteId,
    initial,
}: {
    siteId: number;
    initial: Option[];
}) {
    const router = useRouter();

    const [items, setItems] = useState<Option[]>(initial);
    const [newLabel, setNewLabel] = useState("");
    const [newValue, setNewValue] = useState("");
    const [newIcon, setNewIcon] = useState("");

    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [pending, startTransition] = useTransition();

    const initialSignature = useMemo(() => JSON.stringify(initial), [initial]);

    const [previousInitialSignature, setPreviousInitialSignature] =
        useState(initialSignature);

    const isDirty = useMemo(
        () =>
            JSON.stringify(items) !== initialSignature ||
            Boolean(newLabel.trim() || newValue.trim() || newIcon.trim()),
        [items, initialSignature, newLabel, newValue, newIcon],
    );

    if (previousInitialSignature !== initialSignature) {
        setPreviousInitialSignature(initialSignature);

        if (!isDirty || success) {
            setItems(initial);
            setNewLabel("");
            setNewValue("");
            setNewIcon("");
            setError(null);
            setSuccess(false);
        }
    }

    const resetNewItem = () => {
        setNewLabel("");
        setNewValue("");
        setNewIcon("");
    };

    const resetForm = () => {
        setItems(initial);
        resetNewItem();
        setError(null);
        setSuccess(false);
    };

    const updateItem = (index: number, patch: Partial<Option>) => {
        setItems((previous) =>
            previous.map((item, currentIndex) =>
                currentIndex === index ? { ...item, ...patch } : item,
            ),
        );

        setError(null);
        setSuccess(false);
    };

    const removeItem = (index: number) => {
        const item = items[index];

        // Встроенные платформы остаются в каталоге.
        if (!item || defaultValues.has(item.value)) return;

        setItems((previous) =>
            previous.filter((_, currentIndex) => currentIndex !== index),
        );

        setError(null);
        setSuccess(false);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (pending) return;

        setError(null);
        setSuccess(false);

        const trimmedLabel = newLabel.trim();
        const trimmedValue = normalizeKey(newValue);
        const trimmedIcon = newIcon.trim();

        const hasNewItem = Boolean(trimmedLabel || trimmedValue || trimmedIcon);

        if (hasNewItem && (!trimmedLabel || !trimmedValue)) {
            setError(
                "Для новой социальной сети необходимо заполнить название и системный ключ.",
            );
            return;
        }

        if (trimmedValue === RESERVED_VALUE) {
            setError(`Ключ «${RESERVED_VALUE}» зарезервирован системой.`);
            return;
        }

        const normalizedItems = items.map((item) => ({
            ...item,
            label: item.label.trim(),
            value: normalizeKey(item.value),
            icon: item.icon?.trim() || undefined,
        }));

        for (let index = 0; index < normalizedItems.length; index++) {
            const item = normalizedItems[index];

            if (!item.label || !item.value) {
                setError(
                    `Заполните название и системный ключ социальной сети №${index + 1}.`,
                );
                return;
            }

            if (item.value === RESERVED_VALUE) {
                setError(`Ключ «${RESERVED_VALUE}» зарезервирован системой.`);
                return;
            }
        }

        const allKeys = normalizedItems.map((item) => item.value);

        if (new Set(allKeys).size !== allKeys.length) {
            setError(
                "Системные ключи социальных сетей должны быть уникальными.",
            );
            return;
        }

        if (hasNewItem && allKeys.includes(trimmedValue)) {
            setError("Социальная сеть с таким ключом уже существует.");
            return;
        }

        const formData = new FormData();

        formData.append("id", String(siteId));
        formData.append("items", JSON.stringify(normalizedItems));

        if (hasNewItem) {
            formData.append(
                "newItem",
                JSON.stringify({
                    label: trimmedLabel,
                    value: trimmedValue,
                    icon: trimmedIcon || undefined,
                }),
            );
        }

        startTransition(async () => {
            try {
                const result = await updateSocialOptions(formData);

                if (result?.error) {
                    setError(result.error);
                    return;
                }

                const savedItems = hasNewItem
                    ? [
                          ...normalizedItems,
                          {
                              label: trimmedLabel,
                              value: trimmedValue,
                              icon: trimmedIcon || undefined,
                          },
                      ]
                    : normalizedItems;

                setItems(savedItems);
                resetNewItem();
                setSuccess(true);

                router.refresh();
            } catch {
                setError("Не удалось сохранить настройки. Попробуйте ещё раз.");
            }
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-(--border) bg-(--bg-secondary)">
                        <Layers3 size={19} className="text-(--accent)" />
                    </div>

                    <div className="min-w-0">
                        <h3 className="text-base font-semibold text-(--text-primary)">
                            Каталог социальных сетей
                        </h3>
                        <p className="mt-0.5 text-sm text-(--text-muted)">
                            Управление платформами и их логотипами для футера.
                        </p>
                    </div>
                </div>

                <div className="flex w-fit items-center gap-2 rounded-full border border-(--border) bg-(--bg-secondary) px-3 py-1.5">
                    <span className="size-1.5 rounded-full bg-(--accent)" />
                    <span className="text-xs font-medium text-(--text-secondary)">
                        {items.length} {getNetworkWord(items.length)}
                    </span>
                </div>
            </div>

            {error && (
                <Notice
                    type="error"
                    message={error}
                    onClose={() => setError(null)}
                />
            )}

            {success && (
                <Notice
                    type="success"
                    message="Каталог социальных сетей успешно сохранён."
                />
            )}

            <section className="space-y-3">
                <div>
                    <h4 className="text-sm font-semibold text-(--text-primary)">
                        Доступные платформы
                    </h4>
                    <p className="mt-1 text-xs text-(--text-muted)">
                        Иконки отсюда автоматически используются в редакторе
                        футера.
                    </p>
                </div>

                {items.length === 0 ? (
                    <div className="flex flex-col items-center rounded-2xl border border-dashed border-(--border) bg-(--bg-secondary)/40 px-5 py-10 text-center">
                        <Globe size={22} className="mb-3 text-(--text-muted)" />
                        <p className="text-sm font-medium text-(--text-primary)">
                            Платформ пока нет
                        </p>
                        <p className="mt-1 max-w-xs text-xs text-(--text-muted)">
                            Добавьте первую социальную сеть.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {items.map((item, index) => {
                            const isDefault = defaultValues.has(item.value);

                            return (
                                <article
                                    key={`${item.value}-${index}`}
                                    className="rounded-2xl border border-(--border) bg-(--bg-card) p-4 transition-colors hover:border-(--accent)/30"
                                >
                                    <div className="flex items-center gap-3">
                                        <SocialIconPreview src={item.icon} />

                                        <div className="min-w-0 flex-1">
                                            <h5 className="truncate text-sm font-semibold text-(--text-primary)">
                                                {item.label || "Без названия"}
                                            </h5>

                                            <p className="mt-1 flex items-center gap-1.5 truncate font-mono text-xs text-(--text-muted)">
                                                <Link2 size={12} />
                                                {item.value || "без ключа"}
                                            </p>
                                        </div>

                                        {isDefault ? (
                                            <span
                                                title="Встроенная платформа"
                                                className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-(--border) text-(--text-muted)"
                                            >
                                                <Lock size={14} />
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeItem(index)
                                                }
                                                disabled={pending}
                                                title="Удалить платформу"
                                                aria-label={`Удалить ${item.label}`}
                                                className="flex size-9 shrink-0 items-center justify-center rounded-xl text-(--text-muted) transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>

                                    <div className="my-4 border-t border-(--border)" />

                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field
                                            label="Название"
                                            required
                                            hint="Отображается в редакторе и на сайте."
                                        >
                                            <input
                                                value={item.label}
                                                onChange={(event) =>
                                                    updateItem(index, {
                                                        label: event.target
                                                            .value,
                                                    })
                                                }
                                                placeholder="Название платформы"
                                                disabled={pending}
                                                className={inputCls}
                                            />
                                        </Field>

                                        <Field
                                            label="Системный ключ"
                                            required
                                            hint={
                                                isDefault
                                                    ? "Ключ встроенной платформы нельзя менять."
                                                    : "Используется для идентификации платформы."
                                            }
                                        >
                                            <input
                                                value={item.value}
                                                onChange={(event) =>
                                                    updateItem(index, {
                                                        value: event.target
                                                            .value,
                                                    })
                                                }
                                                placeholder="Например, dzen"
                                                disabled={pending || isDefault}
                                                className={`${inputCls} font-mono`}
                                            />
                                        </Field>
                                    </div>

                                    <div className="mt-4">
                                        <Field
                                            label="Логотип платформы"
                                            hint="SVG, PNG или WebP. Если изображение не задано, используется встроенная иконка."
                                        >
                                            <ImageUploadInput
                                                value={item.icon ?? ""}
                                                onChange={(url) =>
                                                    updateItem(index, {
                                                        icon: url,
                                                    })
                                                }
                                                accept="image/svg+xml,image/png,image/webp"
                                                placeholder="Загрузить логотип или указать URL"
                                            />
                                        </Field>
                                    </div>

                                    {isDefault && (
                                        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-(--text-muted)">
                                            <Lock size={11} />
                                            Встроенная платформа — её нельзя
                                            удалить из каталога.
                                        </p>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </section>

            <section className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card)">
                <div className="flex items-center gap-3 border-b border-(--border) px-4 py-3.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-(--accent)/10 text-(--accent)">
                        <Plus size={17} />
                    </div>

                    <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-(--text-primary)">
                            Новая платформа
                        </h4>
                        <p className="mt-0.5 text-xs text-(--text-muted)">
                            Добавить собственную социальную сеть или мессенджер.
                        </p>
                    </div>
                </div>

                <div className="space-y-4 p-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Название" required>
                            <input
                                value={newLabel}
                                onChange={(event) => {
                                    setNewLabel(event.target.value);
                                    setSuccess(false);
                                }}
                                placeholder="Например, Discord"
                                disabled={pending}
                                className={inputCls}
                            />
                        </Field>

                        <Field label="Системный ключ" required>
                            <input
                                value={newValue}
                                onChange={(event) => {
                                    setNewValue(event.target.value);
                                    setSuccess(false);
                                }}
                                placeholder="Например, discord"
                                disabled={pending}
                                className={`${inputCls} font-mono`}
                            />
                        </Field>
                    </div>

                    <Field
                        label="Логотип"
                        hint="Необязательно. Без изображения будет показана стандартная иконка."
                    >
                        <ImageUploadInput
                            value={newIcon}
                            onChange={(url) => {
                                setNewIcon(url);
                                setSuccess(false);
                            }}
                            accept="image/svg+xml,image/png,image/webp"
                            placeholder="Загрузить логотип или указать URL"
                        />
                    </Field>
                </div>
            </section>

            <div className="sticky bottom-3 z-10 rounded-2xl border border-(--border) bg-(--bg-card)/95 p-3 shadow-lg backdrop-blur-xl">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-2 px-1">
                        <span
                            className={[
                                "size-2 shrink-0 rounded-full",
                                isDirty ? "bg-amber-400" : "bg-emerald-500",
                            ].join(" ")}
                        />

                        <span className="truncate text-xs text-(--text-muted)">
                            {isDirty
                                ? "Есть несохранённые изменения"
                                : "Все изменения сохранены"}
                        </span>
                    </div>

                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={resetForm}
                            disabled={!isDirty || pending}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-(--border) bg-(--bg-secondary) px-4 text-sm font-medium text-(--text-secondary) transition hover:bg-(--bg-primary) disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
                        >
                            <RotateCcw size={15} />
                            Отменить
                        </button>

                        <button
                            type="submit"
                            disabled={!isDirty || pending}
                            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-(--accent) px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                        >
                            {pending ? (
                                <>
                                    <Loader2
                                        size={16}
                                        className="animate-spin"
                                    />
                                    Сохранение…
                                </>
                            ) : (
                                <>
                                    <Save size={16} />
                                    Сохранить
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </form>
    );
}

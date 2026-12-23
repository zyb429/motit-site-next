"use client";

// Общие элементы для панелей редактирования шапки и футера.
// Данные обновляются через dispatch Puck ("replace"), поэтому
// формат данных, превью и история (undo/redo) работают как раньше.

import { createUsePuck, type ComponentData } from "@puckeditor/core";
import { useCallback, useState, type ReactNode } from "react";
import {
    ArrowDown,
    ArrowUp,
    ChevronDown,
    Copy,
    Plus,
    Trash2,
} from "lucide-react";

const usePuck = createUsePuck();

export function useBlockEditor<T extends object>(componentType: string) {
    const data = usePuck((s) => s.appState.data);
    const dispatch = usePuck((s) => s.dispatch);

    const content = data.content ?? [];
    const index = content.findIndex((item) => item.type === componentType);
    const item = index >= 0 ? content[index] : null;
    const props = (item?.props ?? {}) as T;

    const patch = useCallback(
        (partial: Partial<T>) => {
            if (!item) return;

            dispatch({
                type: "replace",
                destinationIndex: index,
                destinationZone: "root:default-zone",
                data: {
                    ...item,
                    props: { ...item.props, ...partial },
                } as ComponentData,
            });
        },
        [dispatch, index, item],
    );

    return { props, patch, exists: Boolean(item) };
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
    if (to < 0 || to >= list.length || from === to) return list;

    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
}

export function Section({
    icon,
    title,
    badge,
    defaultOpen = true,
    children,
}: {
    icon: ReactNode;
    title: string;
    badge?: ReactNode;
    defaultOpen?: boolean;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div className="overflow-hidden rounded-xl border border-(--puck-color-border) bg-(--puck-color-surface)">
            <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-(--puck-color-surface-subtle)"
            >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-(--puck-color-surface-subtle) text-(--puck-color-interactive-active)">
                    {icon}
                </span>

                <span className="flex-1 text-left text-sm font-semibold text-(--puck-color-text)">
                    {title}
                </span>

                {badge}

                <ChevronDown
                    size={14}
                    className={`shrink-0 text-(--puck-color-text-muted) transition-transform ${open ? "rotate-180" : ""}`}
                />
            </button>

            {open && (
                <div className="space-y-3 border-t border-(--puck-color-border) px-3 pb-3 pt-3">
                    {children}
                </div>
            )}
        </div>
    );
}

export function Field({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div>
            <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-(--puck-color-text-secondary)">
                    {label}
                </span>
                {hint}
            </div>
            {children}
        </div>
    );
}

const inputClass =
    "w-full rounded-lg border border-(--puck-color-border) bg-(--puck-color-surface) px-2.5 py-1.5 text-sm text-(--puck-color-text) outline-none transition-colors placeholder:text-(--puck-color-text-muted) focus:border-(--puck-color-interactive-active)";

export function TextInput({
    value,
    onChange,
    placeholder,
    invalid,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    invalid?: boolean;
}) {
    return (
        <input
            type="text"
            value={value}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
            className={`${inputClass} ${invalid ? "border-amber-400/70" : ""}`}
        />
    );
}

export function TextArea({
    value,
    onChange,
    rows = 3,
    placeholder,
}: {
    value: string;
    onChange: (value: string) => void;
    rows?: number;
    placeholder?: string;
}) {
    return (
        <textarea
            value={value}
            rows={rows}
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
            className={`${inputClass} resize-y`}
        />
    );
}

export function SelectInput({
    value,
    onChange,
    options,
}: {
    value: string;
    onChange: (value: string) => void;
    options: Array<{ label: string; value: string }>;
}) {
    return (
        <select
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className={inputClass}
        >
            {options.map((option) => (
                <option key={option.value} value={option.value}>
                    {option.label}
                </option>
            ))}
        </select>
    );
}

export function Toggle({
    checked,
    onChange,
    label,
}: {
    checked: boolean;
    onChange: (value: boolean) => void;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => onChange(!checked)}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-0.5 text-left"
        >
            <span className="text-xs font-medium text-(--puck-color-text-secondary)">
                {label}
            </span>

            <span
                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                    checked
                        ? "bg-(--puck-color-interactive-active)"
                        : "bg-(--puck-color-border)"
                }`}
            >
                <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                        checked ? "left-[18px]" : "left-0.5"
                    }`}
                />
            </span>
        </button>
    );
}

export function RowControls({
    onUp,
    onDown,
    onRemove,
    onDuplicate,
    canUp,
    canDown,
}: {
    onUp: () => void;
    onDown: () => void;
    onRemove: () => void;
    onDuplicate?: () => void;
    canUp: boolean;
    canDown: boolean;
}) {
    const buttonClass =
        "rounded-md p-1 text-(--puck-color-text-muted) transition-colors hover:bg-(--puck-color-surface-subtle) hover:text-(--puck-color-text) disabled:opacity-30 disabled:hover:bg-transparent";

    return (
        <div className="flex shrink-0 items-center gap-0.5">
            <button
                type="button"
                onClick={onUp}
                disabled={!canUp}
                title="Выше"
                className={buttonClass}
            >
                <ArrowUp size={13} />
            </button>

            <button
                type="button"
                onClick={onDown}
                disabled={!canDown}
                title="Ниже"
                className={buttonClass}
            >
                <ArrowDown size={13} />
            </button>

            {onDuplicate && (
                <button
                    type="button"
                    onClick={onDuplicate}
                    title="Дублировать"
                    className={buttonClass}
                >
                    <Copy size={13} />
                </button>
            )}

            <button
                type="button"
                onClick={onRemove}
                title="Удалить"
                className="rounded-md p-1 text-(--puck-color-text-muted) transition-colors hover:bg-red-500/10 hover:text-red-500"
            >
                <Trash2 size={13} />
            </button>
        </div>
    );
}

export function ListRow({
    title,
    warning,
    controls,
    children,
}: {
    title: ReactNode;
    warning?: boolean;
    controls: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="space-y-2 rounded-lg border border-(--puck-color-border) bg-(--puck-color-surface-subtle)/40 p-2.5">
            <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-(--puck-color-text-secondary)">
                    {warning && (
                        <span
                            title="Заполните название и ссылку"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
                        />
                    )}
                    <span className="truncate">{title}</span>
                </span>
                {controls}
            </div>
            {children}
        </div>
    );
}

export function AddButton({
    onClick,
    children,
}: {
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-(--puck-color-border) px-3 py-2 text-xs font-medium text-(--puck-color-text-secondary) transition-colors hover:border-(--puck-color-interactive-active) hover:text-(--puck-color-interactive-active)"
        >
            <Plus size={14} />
            {children}
        </button>
    );
}

export function HintChip({
    onClick,
    children,
}: {
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 text-[11px] text-amber-600 transition-colors hover:bg-amber-400/20"
        >
            {children}
        </button>
    );
}

export function CountBadge({ count }: { count: number }) {
    if (count === 0) return null;

    return (
        <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-medium text-amber-600">
            {count} незаполнено
        </span>
    );
}

export function StyleCard({
    title,
    description,
    selected,
    onClick,
    preview,
}: {
    title: string;
    description: string;
    selected: boolean;
    onClick: () => void;
    preview: ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex-1 rounded-xl border p-2 text-left transition-all ${
                selected
                    ? "border-(--puck-color-interactive-active) ring-2 ring-(--puck-color-interactive-active)/30 bg-(--puck-color-surface-subtle)"
                    : "border-(--puck-color-border) hover:border-(--puck-color-border-hover) hover:bg-(--puck-color-surface-subtle)/50"
            }`}
        >
            <div className="mb-1.5 overflow-hidden rounded-lg border border-(--puck-color-border) bg-(--puck-color-surface-muted) p-1.5">
                {preview}
            </div>
            <div className="text-xs font-semibold text-(--puck-color-text)">
                {title}
            </div>
            <div className="mt-0.5 text-[10px] leading-snug text-(--puck-color-text-muted)">
                {description}
            </div>
        </button>
    );
}

export function RangeInput({
    value,
    onChange,
    min,
    max,
    step = 1,
    suffix,
}: {
    value: number;
    onChange: (value: number) => void;
    min: number;
    max: number;
    step?: number;
    suffix?: string;
}) {
    return (
        <div className="flex items-center gap-2">
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(event) => onChange(Number(event.target.value))}
                className="flex-1 accent-(--puck-color-interactive-active)"
            />
            <span className="w-12 shrink-0 text-right text-xs tabular-nums text-(--puck-color-text-secondary)">
                {value}
                {suffix}
            </span>
        </div>
    );
}

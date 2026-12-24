
"use client";

import { useState } from "react";
import type { DragEvent } from "react";
import {
    ArrowDown,
    ArrowUp,
    BarChart3,
    Building2,
    Copy,
    FileBadge,
    FileQuestion,
    Handshake,
    Headphones,
    Image,
    Layers,
    Mail,
    MousePointerClick,
    Network,
    Quote,
    ShieldCheck,
    Sparkles,
    Trash2,
    GripVertical,
    type LucideIcon,
} from "lucide-react";
import type { ComponentData } from "@puckeditor/core";

type LayersPanelProps = {
    items: ComponentData[];
    selectedIndex: number | null;
    onSelect: (index: number) => void;
    onMove: (sourceIndex: number, destinationIndex: number) => void;
    onDuplicate: (index: number) => void;
    onRemove: (index: number) => void;
};

type BlockMeta = {
    title: string;
    description: string;
    icon: LucideIcon;
};

type DropPosition = {
    index: number;
    position: "before" | "after";
};

const BLOCK_META: Record<string, BlockMeta> = {
    Hero: {
        title: "Главный экран",
        description: "Первый экран страницы",
        icon: Image,
    },
    Directions: {
        title: "Направления",
        description: "Направления деятельности",
        icon: Network,
    },
    CallToAction: {
        title: "Призыв к действию",
        description: "CTA-блок",
        icon: MousePointerClick,
    },
    About: {
        title: "О компании",
        description: "Информация о компании",
        icon: Building2,
    },
    WhyChooseUs: {
        title: "Почему мы",
        description: "Компетенции компании",
        icon: Sparkles,
    },
    Advantages: {
        title: "Преимущества",
        description: "Преимущества сотрудничества",
        icon: ShieldCheck,
    },
    KeyServices: {
        title: "Ключевые услуги",
        description: "Основные услуги",
        icon: Headphones,
    },
    Partners: {
        title: "Партнёры",
        description: "Партнёры компании",
        icon: Handshake,
    },
    FAQ: {
        title: "Частые вопросы",
        description: "Вопросы и ответы",
        icon: FileQuestion,
    },
    Contact: {
        title: "Контакты",
        description: "Контактная информация",
        icon: Mail,
    },
    QualityManagement: {
        title: "Менеджмент качества",
        description: "Документы и сертификаты",
        icon: FileBadge,
    },
    Testimonials: {
        title: "Отзывы",
        description: "Отзывы клиентов",
        icon: Quote,
    },
    Stats: {
        title: "Статистика",
        description: "Показатели компании",
        icon: BarChart3,
    },
};

export function LayersPanel({
    items,
    selectedIndex,
    onSelect,
    onMove,
    onDuplicate,
    onRemove,
}: LayersPanelProps) {
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [dropPosition, setDropPosition] = useState<DropPosition | null>(null);

    const resetDrag = () => {
        setDraggedIndex(null);
        setDropPosition(null);
    };

    const handleDragStart = (
        event: DragEvent<HTMLDivElement>,
        index: number,
    ) => {
        setDraggedIndex(index);
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", String(index));
    };

    const handleDragOver = (
        event: DragEvent<HTMLDivElement>,
        index: number,
    ) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";

        if (draggedIndex === null || draggedIndex === index) {
            setDropPosition(null);
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const position =
            event.clientY < rect.top + rect.height / 2
                ? "before"
                : "after";

        setDropPosition((current) => {
            if (
                current?.index === index &&
                current.position === position
            ) {
                return current;
            }

            return { index, position };
        });
    };

    const handleDrop = (
        event: DragEvent<HTMLDivElement>,
        targetIndex: number,
    ) => {
        event.preventDefault();

        const rawSourceIndex = event.dataTransfer.getData("text/plain");
        const sourceIndex = Number(rawSourceIndex);

        if (
            rawSourceIndex !== "" &&
            Number.isInteger(sourceIndex) &&
            sourceIndex >= 0 &&
            sourceIndex < items.length &&
            sourceIndex !== targetIndex
        ) {
            const rect = event.currentTarget.getBoundingClientRect();
            const isAfter =
                event.clientY >= rect.top + rect.height / 2;

            // Учитываем смещение индекса после удаления исходного блока.
            const destinationIndex =
                targetIndex +
                (isAfter ? 1 : 0) -
                (sourceIndex < targetIndex ? 1 : 0);

            const safeDestinationIndex = Math.max(
                0,
                Math.min(items.length - 1, destinationIndex),
            );

            if (sourceIndex !== safeDestinationIndex) {
                onMove(sourceIndex, safeDestinationIndex);
            }
        }

        resetDrag();
    };

    const handleDragEnd = () => {
        resetDrag();
    };

    return (
        <div className="flex flex-col gap-2 p-2">
            <div className="flex items-center justify-between px-2 py-2">
                <div className="flex items-center gap-2">
                    <Layers
                        size={16}
                        className="text-(--puck-color-text-secondary)"
                    />

                    <span className="text-sm font-semibold text-(--puck-color-text)">
                        Структура страницы
                    </span>
                </div>

                <span className="rounded-md bg-(--puck-color-surface-subtle) px-2 py-0.5 text-xs text-(--puck-color-text-secondary)">
                    {items.length}
                </span>
            </div>

            {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                    <Layers
                        size={28}
                        className="text-(--puck-color-text-secondary)"
                    />

                    <p className="text-sm font-medium text-(--puck-color-text)">
                        Страница пуста
                    </p>

                    <p className="text-xs text-(--puck-color-text-secondary)">
                        Добавьте блок из библиотеки компонентов.
                    </p>
                </div>
            ) : (
                <div className="flex flex-col gap-1">
                    {items.map((item, index) => {
                        const meta = BLOCK_META[item.type];
                        const Icon = meta?.icon ?? Layers;
                        const isSelected = selectedIndex === index;
                        const isDragging = draggedIndex === index;
                        const isDropTarget = dropPosition?.index === index;

                        return (
                            <div
                                key={String(
                                    item.props?.id ?? `${item.type}-${index}`,
                                )}
                                draggable
                                onDragStart={(event) =>
                                    handleDragStart(event, index)
                                }
                                onDragOver={(event) =>
                                    handleDragOver(event, index)
                                }
                                onDrop={(event) =>
                                    handleDrop(event, index)
                                }
                                onDragEnd={handleDragEnd}
                                className={[
                                    "group relative flex items-center gap-2 rounded-lg border px-2 py-2 transition-all",
                                    isSelected
                                        ? "border-(--puck-color-interactive) bg-(--puck-color-interactive-subtle)"
                                        : "border-transparent hover:border-(--puck-color-border) hover:bg-(--puck-color-surface-subtle)",
                                    isDragging
                                        ? "scale-[0.98] opacity-40"
                                        : "",
                                    isDropTarget
                                        ? "border-(--puck-color-interactive) border-dashed"
                                        : "",
                                ].join(" ")}
                            >
                                {isDropTarget && dropPosition && (
                                    <span
                                        className={[
                                            "pointer-events-none absolute left-2 right-2 z-10 h-0.5 rounded-full bg-(--puck-color-interactive)",
                                            dropPosition.position === "before"
                                                ? "-top-1"
                                                : "-bottom-1",
                                        ].join(" ")}
                                    />
                                )}

                                <span
                                    className="flex size-6 shrink-0 cursor-grab items-center justify-center rounded text-(--puck-color-text-secondary) opacity-50 transition-opacity hover:opacity-100 active:cursor-grabbing"
                                    title="Перетащить блок"
                                >
                                    <GripVertical size={16} />
                                </span>

                                <button
                                    type="button"
                                    onClick={() => onSelect(index)}
                                    aria-pressed={isSelected}
                                    className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none"
                                >
                                    <span
                                        className={[
                                            "flex size-8 shrink-0 items-center justify-center rounded-md",
                                            isSelected
                                                ? "bg-(--puck-color-interactive-subtle) text-(--puck-color-interactive)"
                                                : "bg-(--puck-color-surface-subtle) text-(--puck-color-text-secondary)",
                                        ].join(" ")}
                                    >
                                        <Icon size={16} />
                                    </span>

                                    <span className="min-w-0 flex-1">
                                        <span
                                            className={[
                                                "block truncate text-sm font-medium",
                                                isSelected
                                                    ? "text-(--puck-color-interactive)"
                                                    : "text-(--puck-color-text)",
                                            ].join(" ")}
                                        >
                                            {meta?.title ?? item.type}
                                        </span>

                                        <span className="block truncate text-xs text-(--puck-color-text-secondary)">
                                            {meta?.description ?? "Блок страницы"}
                                        </span>
                                    </span>

                                    <span className="shrink-0 text-xs tabular-nums text-(--puck-color-text-secondary)">
                                        {String(index + 1).padStart(2, "0")}
                                    </span>
                                </button>

                                <div className="flex shrink-0 items-center">
                                    <button
                                        type="button"
                                        aria-label="Переместить блок вверх"
                                        title="Переместить вверх"
                                        disabled={index === 0}
                                        onClick={() => onMove(index, index - 1)}
                                        className="flex size-7 items-center justify-center rounded-md text-(--puck-color-text-secondary) transition-colors hover:bg-(--puck-color-surface-subtle) hover:text-(--puck-color-text) disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                        <ArrowUp size={14} />
                                    </button>

                                    <button
                                        type="button"
                                        aria-label="Переместить блок вниз"
                                        title="Переместить вниз"
                                        disabled={index === items.length - 1}
                                        onClick={() => onMove(index, index + 1)}
                                        className="flex size-7 items-center justify-center rounded-md text-(--puck-color-text-secondary) transition-colors hover:bg-(--puck-color-surface-subtle) hover:text-(--puck-color-text) disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                        <ArrowDown size={14} />
                                    </button>

                                    <button
                                        type="button"
                                        aria-label="Дублировать блок"
                                        title="Дублировать"
                                        onClick={() => onDuplicate(index)}
                                        className="flex size-7 items-center justify-center rounded-md text-(--puck-color-text-secondary) transition-colors hover:bg-(--puck-color-surface-subtle) hover:text-(--puck-color-text)"
                                    >
                                        <Copy size={14} />
                                    </button>

                                    <button
                                        type="button"
                                        aria-label="Удалить блок"
                                        title="Удалить"
                                        onClick={() => {
                                            const confirmed = window.confirm(
                                                `Удалить блок «${meta?.title ?? item.type}»?`,
                                            );

                                            if (confirmed) {
                                                onRemove(index);
                                            }
                                        }}
                                        className="flex size-7 items-center justify-center rounded-md text-(--puck-color-text-secondary) transition-colors hover:bg-red-500/10 hover:text-red-500"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

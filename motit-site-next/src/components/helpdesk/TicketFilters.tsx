"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState, useTransition, useEffect, useRef } from "react";
import { Search, X, SlidersHorizontal, ChevronDown } from "lucide-react";

type Option = {
    value: string;
    label: string;
};

interface Props {
    statuses: Option[];
    priorities: Option[];
    categories: Option[];
    agents: Option[];
    basePath: string;
}

export function TicketFilters({
    statuses,
    priorities,
    categories,
    agents,
    basePath,
}: Props) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [pending, startTransition] = useTransition();
    const [panelOpen, setPanelOpen] = useState(false);

    const panelRef = useRef<HTMLDivElement>(null);
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const selectedStatuses = searchParams.getAll("status");
    const selectedPriorities = searchParams.getAll("priority");
    const selectedCategories = searchParams.getAll("category");
    const selectedAgents = searchParams.getAll("assigneeId");

    const hasFilters =
        selectedStatuses.length > 0 ||
        selectedPriorities.length > 0 ||
        selectedAgents.length > 0 ||
        selectedCategories.length > 0 ||
        Boolean(searchParams.get("categorySlug"));

    const activeCount =
        selectedStatuses.length +
        selectedPriorities.length +
        selectedCategories.length +
        selectedAgents.length;

    // Блокировка скролла body на мобильных
    useEffect(() => {
        if (panelOpen && window.innerWidth < 640) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }

        return () => {
            document.body.style.overflow = "";
        };
    }, [panelOpen]);

    // Закрытие по клику вне панели на десктопе
    useEffect(() => {
        if (!panelOpen) return;

        function onDocClick(e: MouseEvent) {
            if (window.innerWidth < 640) return;

            if (
                panelRef.current &&
                !panelRef.current.contains(e.target as Node)
            ) {
                setPanelOpen(false);
            }
        }

        document.addEventListener("mousedown", onDocClick);

        return () => {
            document.removeEventListener("mousedown", onDocClick);
        };
    }, [panelOpen]);

    // Закрытие по Escape
    useEffect(() => {
        if (!panelOpen) return;

        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setPanelOpen(false);
            }
        };

        document.addEventListener("keydown", onKey);

        return () => {
            document.removeEventListener("keydown", onKey);
        };
    }, [panelOpen]);

    // Очистка таймера поиска
    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    // Обновление одного параметра
    const update = useCallback(
        (key: string, value: string | null) => {
            const params = new URLSearchParams(searchParams.toString());

            if (value === null || value === "") {
                params.delete(key);
            } else {
                params.set(key, value);
            }

            params.delete("page");

            if (key === "category") {
                params.delete("categorySlug");
            }

            startTransition(() => {
                router.push(`${basePath}?${params.toString()}`);
            });
        },
        [router, searchParams, basePath],
    );

    // Обновление нескольких значений одного фильтра
    const updateMany = useCallback(
        (key: string, values: string[]) => {
            const params = new URLSearchParams(searchParams.toString());

            params.delete(key);

            values.forEach((value) => {
                if (value) {
                    params.append(key, value);
                }
            });

            params.delete("page");

            if (key === "category") {
                params.delete("categorySlug");
            }

            startTransition(() => {
                router.push(`${basePath}?${params.toString()}`);
            });
        },
        [router, searchParams, basePath],
    );

    // Изменение сортировки
    const updateSort = (value: string) => {
        const [sort, dir] = value.split(":");
        const params = new URLSearchParams(searchParams.toString());

        params.set("sort", sort);
        params.set("dir", dir);
        params.delete("page");

        startTransition(() => {
            router.push(`${basePath}?${params.toString()}`);
        });
    };

    // Сброс фильтров
    const reset = () => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        startTransition(() => {
            router.push(basePath);
            setPanelOpen(false);
        });
    };

    // Поиск с debounce
    const handleSearch = (value: string) => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
        }

        searchTimeoutRef.current = setTimeout(() => {
            update("search", value);
        }, 300);
    };

    const currentSort = `${searchParams.get("sort") ?? "updated"}:${
        searchParams.get("dir") ?? "desc"
    }`;

    const filtersContent = (
        <>
            <MultiSelectField
                label="Статус"
                options={statuses}
                selected={selectedStatuses}
                onChange={(values) => updateMany("status", values)}
            />

            <MultiSelectField
                label="Приоритет"
                options={priorities}
                selected={selectedPriorities}
                onChange={(values) => updateMany("priority", values)}
            />

            {categories.length > 0 && (
                <MultiSelectField
                    label="Категория"
                    options={categories}
                    selected={selectedCategories}
                    onChange={(values) => updateMany("category", values)}
                />
            )}

            <MultiSelectField
                label="Исполнитель"
                options={[
                    { value: "me", label: "Мои" },
                    { value: "unassigned", label: "Без исполнителя" },
                    ...agents,
                ]}
                selected={selectedAgents}
                onChange={(values) => updateMany("assigneeId", values)}
            />

            <FilterField label="Сортировка">
                <select
                    value={currentSort}
                    onChange={(e) => updateSort(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-(--bg-secondary) border border-(--border) text-(--text-primary) text-sm focus:border-(--accent) outline-none"
                >
                    <option value="updated:desc">Обновлённые ↓</option>
                    <option value="updated:asc">Обновлённые ↑</option>
                    <option value="created:desc">Новые ↓</option>
                    <option value="created:asc">Старые ↑</option>
                    <option value="priority:desc">Приоритет ↓</option>
                    <option value="priority:asc">Приоритет ↑</option>
                    <option value="deadline:asc">Дедлайн ↑</option>
                    <option value="deadline:desc">Дедлайн ↓</option>
                </select>
            </FilterField>
        </>
    );

    return (
        <div className="mb-3">
            <div className="flex items-center gap-2">
                {/* Поиск */}
                <div className="relative flex-1 min-w-0">
                    <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-(--text-muted) pointer-events-none"
                    />

                    <input
                        key={searchParams.get("search") ?? ""}
                        defaultValue={searchParams.get("search") ?? ""}
                        onChange={(e) => handleSearch(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") {
                                if (searchTimeoutRef.current) {
                                    clearTimeout(searchTimeoutRef.current);
                                }

                                update("search", e.currentTarget.value);
                            }
                        }}
                        placeholder="Поиск по тикетам…"
                        className="w-full pl-9 pr-9 py-2.5 bg-(--bg-card) border border-(--border) text-(--text-primary) text-sm focus:border-(--accent) focus:ring-1 focus:ring-(--accent-dim) outline-none transition-all"
                    />

                    {searchParams.get("search") && (
                        <button
                            type="button"
                            onClick={() => update("search", null)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-(--text-muted) hover:text-(--text-primary)"
                            aria-label="Очистить поиск"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>

                {/* Кнопка фильтров */}
                <div className="relative shrink-0" ref={panelRef}>
                    <button
                        type="button"
                        onClick={() => setPanelOpen((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-sm font-medium transition-colors ${
                            hasFilters || panelOpen
                                ? "bg-(--accent) text-(--bg-primary) border-(--accent)"
                                : "bg-(--bg-card) text-(--text-secondary) border-(--border) hover:border-(--accent) hover:text-(--accent)"
                        }`}
                        aria-expanded={panelOpen}
                    >
                        <SlidersHorizontal size={16} />

                        <span className="hidden sm:inline">Фильтры</span>

                        {activeCount > 0 && (
                            <span
                                className={`text-[10px] font-semibold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1 ${
                                    hasFilters || panelOpen
                                        ? "bg-(--bg-primary) text-(--accent)"
                                        : "bg-(--accent-dim) text-(--accent)"
                                }`}
                            >
                                {activeCount}
                            </span>
                        )}

                        <ChevronDown
                            size={14}
                            className={`transition-transform ${
                                panelOpen ? "rotate-180" : ""
                            }`}
                        />
                    </button>

                    {/* Десктоп: Popover */}
                    {panelOpen && (
                        <div className="hidden sm:block absolute right-0 top-full mt-2 z-40 w-96 max-w-[calc(100vw-1rem)] rounded-xl border border-(--border) bg-(--bg-card) shadow-xl p-5 space-y-3.5">
                            <div className="flex items-center justify-between">
                                <div className="text-sm font-semibold text-(--text-primary)">
                                    Фильтры
                                </div>

                                {hasFilters && (
                                    <button
                                        type="button"
                                        onClick={reset}
                                        className="text-xs text-(--accent) hover:underline"
                                    >
                                        Сбросить
                                    </button>
                                )}
                            </div>

                            {filtersContent}

                            <button
                                type="button"
                                onClick={() => setPanelOpen(false)}
                                className="w-full py-2.5 rounded-lg bg-(--accent) text-(--bg-primary) text-sm font-medium hover:bg-(--accent-hover) transition-colors"
                            >
                                Готово
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Мобильные: Bottom Sheet */}
            {panelOpen && (
                <div className="sm:hidden fixed inset-0 z-[100] flex items-end">
                    <div
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={() => setPanelOpen(false)}
                        aria-hidden="true"
                    />

                    <div className="relative w-full max-h-[85vh] rounded-t-3xl border-t border-(--border) bg-(--bg-card) shadow-2xl flex flex-col overflow-hidden">
                        <div className="w-12 h-1.5 bg-(--border) rounded-full mx-auto mt-3 shrink-0" />

                        <div className="flex items-center justify-between px-4 py-3 border-b border-(--border) shrink-0">
                            <div className="text-base font-semibold text-(--text-primary)">
                                Фильтры
                            </div>

                            <button
                                type="button"
                                onClick={() => setPanelOpen(false)}
                                className="p-2 rounded-lg text-(--text-muted) hover:bg-(--bg-secondary) active:scale-95 transition-all"
                                aria-label="Закрыть"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Скроллится только контент */}
                        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3">
                            {filtersContent}
                        </div>

                        <div className="p-4 border-t border-(--border) flex gap-2 shrink-0 pb-safe">
                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={reset}
                                    className="flex-1 py-2.5 rounded-lg border border-(--border) text-(--text-secondary) text-sm font-medium hover:bg-(--bg-secondary)"
                                >
                                    Сбросить
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={() => setPanelOpen(false)}
                                className="flex-1 py-2.5 rounded-lg bg-(--accent) text-(--bg-primary) text-sm font-semibold"
                            >
                                Применить
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {pending && (
                <div className="mt-2 flex items-center gap-2 text-xs text-(--text-muted)">
                    <div className="w-3 h-3 rounded-full border-2 border-(--accent) border-t-transparent animate-spin" />
                    Загрузка…
                </div>
            )}
        </div>
    );
}

function MultiSelectField({
    label,
    options,
    selected,
    onChange,
}: {
    label: string;
    options: Option[];
    selected: string[];
    onChange: (values: string[]) => void;
}) {
    return (
        <div>
            <label className="block text-xs font-medium text-(--text-muted) mb-1.5">
                {label}

                {selected.length > 0 && (
                    <span className="ml-1.5 text-(--accent)">
                        ({selected.length})
                    </span>
                )}
            </label>

            <div
                className={`overflow-y-auto rounded-lg border border-(--border) bg-(--bg-secondary) p-2 space-y-1 ${
                    options.length > 4 ? "max-h-[168px]" : ""
                }`}
            >
                {options.map((option) => {
                    const checked = selected.includes(option.value);

                    return (
                        <label
                            key={option.value}
                            className="flex items-center gap-2.5 px-2 py-2 rounded-md cursor-pointer hover:bg-(--bg-card) transition-colors"
                        >
                            <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                    const next = e.target.checked
                                        ? [...selected, option.value]
                                        : selected.filter(
                                              (value) => value !== option.value,
                                          );

                                    onChange(next);
                                }}
                                className="size-4 shrink-0 rounded accent-(--accent)"
                            />

                            <span className="text-sm text-(--text-primary)">
                                {option.label}
                            </span>
                        </label>
                    );
                })}

                {options.length === 0 && (
                    <div className="px-2 py-3 text-xs text-(--text-muted)">
                        Нет доступных вариантов
                    </div>
                )}
            </div>
        </div>
    );
}

function FilterField({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <label className="block text-xs font-medium text-(--text-muted) mb-1">
                {label}
            </label>

            {children}
        </div>
    );
}

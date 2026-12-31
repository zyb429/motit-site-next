
"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    useTransition,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
    Search,
    X,
    RotateCcw,
    RefreshCw,
    ChevronDown,
    Check,
} from "lucide-react";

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

type MultiSelectProps = {
    label: string;
    placeholder: string;
    options: Option[];
    selected: string[];
    onChange: (values: string[]) => void;
};

type SingleSelectProps = {
    label: string;
    placeholder: string;
    value: string;
    options: Option[];
    onChange: (value: string) => void;
};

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

    const searchTimeoutRef =
        useRef<ReturnType<typeof setTimeout> | null>(null);

    const selectedStatuses = searchParams.getAll("status");
    const selectedPriorities = searchParams.getAll("priority");
    const selectedCategories = searchParams.getAll("category");
    const selectedAgents = searchParams.getAll("assigneeId");

    const currentSearch = searchParams.get("search") ?? "";

    const currentSort = `${searchParams.get("sort") ?? "updated"}:${
        searchParams.get("dir") ?? "desc"
    }`;

    const activeCount =
        selectedStatuses.length +
        selectedPriorities.length +
        selectedCategories.length +
        selectedAgents.length +
        (searchParams.get("categorySlug") ? 1 : 0);

    const hasFilters = activeCount > 0 || Boolean(currentSearch);

    const assigneeOptions = [
        { value: "me", label: "Мои обращения" },
        { value: "unassigned", label: "Без исполнителя" },
        ...agents,
    ];

    const clearSearchTimeout = useCallback(() => {
        if (searchTimeoutRef.current) {
            clearTimeout(searchTimeoutRef.current);
            searchTimeoutRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => clearSearchTimeout();
    }, [clearSearchTimeout]);

    const navigate = useCallback(
        (params: URLSearchParams) => {
            const query = params.toString();

            startTransition(() => {
                router.push(`${basePath}${query ? `?${query}` : ""}`);
            });
        },
        [router, basePath],
    );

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

            navigate(params);
        },
        [searchParams, navigate],
    );

    const updateMany = useCallback(
        (key: string, values: string[]) => {
            const params = new URLSearchParams(searchParams.toString());

            params.delete(key);

            for (const value of values) {
                if (value) params.append(key, value);
            }

            params.delete("page");

            if (key === "category") {
                params.delete("categorySlug");
            }

            navigate(params);
        },
        [searchParams, navigate],
    );

    const updateSort = (value: string) => {
        const [sort, dir] = value.split(":");
        const params = new URLSearchParams(searchParams.toString());

        params.set("sort", sort);
        params.set("dir", dir);
        params.delete("page");

        navigate(params);
    };

    const reset = () => {
        clearSearchTimeout();

        startTransition(() => {
            router.push(basePath);
        });
    };

    const handleSearch = (value: string) => {
        clearSearchTimeout();

        searchTimeoutRef.current = setTimeout(() => {
            update("search", value.trim() || null);
        }, 350);
    };

    const removeValue = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());

        const values = params.getAll(key).filter(
            (item) => item !== value,
        );

        params.delete(key);

        for (const item of values) {
            params.append(key, item);
        }

        params.delete("page");

        if (key === "category") {
            params.delete("categorySlug");
        }

        navigate(params);
    };

    const getLabel = (options: Option[], value: string) =>
        options.find((option) => option.value === value)?.label ?? value;

    return (
        <div className="space-y-3">
            {/* Поиск */}
            <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                    <Search
                        size={17}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--text-muted)"
                    />

                    <input
                        key={currentSearch}
                        defaultValue={currentSearch}
                        onChange={(event) =>
                            handleSearch(event.target.value)
                        }
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                clearSearchTimeout();

                                update(
                                    "search",
                                    event.currentTarget.value.trim() || null,
                                );
                            }
                        }}
                        placeholder="Поиск по обращениям..."
                        aria-label="Поиск по обращениям"
                        className="h-11 w-full rounded-xl border border-(--border) bg-(--bg-secondary) pl-10 pr-10 text-sm text-(--text-primary) outline-none transition-colors placeholder:text-(--text-muted) focus:border-(--accent) focus:ring-2 focus:ring-(--accent-dim)"
                    />

                    {currentSearch && (
                        <button
                            type="button"
                            onClick={() => {
                                clearSearchTimeout();
                                update("search", null);
                            }}
                            aria-label="Очистить поиск"
                            className="absolute right-2.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-(--text-muted) hover:bg-(--bg-card-hover) hover:text-(--text-primary)"
                        >
                            <X size={15} />
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() => {
                        clearSearchTimeout();

                        startTransition(() => router.refresh());
                    }}
                    disabled={pending}
                    aria-label="Обновить список"
                    title="Обновить"
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-(--border) bg-(--bg-secondary) text-(--text-secondary) transition-colors hover:border-(--accent)/50 hover:text-(--accent) disabled:opacity-50"
                >
                    <RefreshCw
                        size={17}
                        className={pending ? "animate-spin" : ""}
                    />
                </button>
            </div>

            {/* Статусы */}
            {statuses.length > 0 && (
                <section className="space-y-2">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-(--text-primary)">
                            Статус
                        </h3>

                        {selectedStatuses.length > 0 && (
                            <button
                                type="button"
                                onClick={() => updateMany("status", [])}
                                className="text-[11px] text-(--text-muted) transition-colors hover:text-(--accent)"
                            >
                                Очистить
                            </button>
                        )}
                    </div>

                    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-none">
                        {statuses.map((option) => {
                            const checked = selectedStatuses.includes(
                                option.value,
                            );

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={checked}
                                    onClick={() => {
                                        const next = checked
                                            ? selectedStatuses.filter(
                                                  (value) =>
                                                      value !== option.value,
                                              )
                                            : [
                                                  ...selectedStatuses,
                                                  option.value,
                                              ];

                                        updateMany("status", next);
                                    }}
                                    className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                                        checked
                                            ? "border-(--accent) bg-(--accent) text-(--bg-primary)"
                                            : "border-(--border) bg-(--bg-secondary) text-(--text-secondary) hover:border-(--accent)/50 hover:text-(--text-primary)"
                                    }`}
                                >
                                    {checked && <Check size={13} />}
                                    {option.label}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Дополнительные фильтры */}
            <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-(--text-primary)">
                        Фильтры
                    </h3>

                    {activeCount > 0 && (
                        <span className="rounded-md bg-(--accent-dim) px-2 py-1 text-[10px] font-semibold tabular-nums text-(--accent)">
                            {activeCount} выбрано
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <MultiSelectDropdown
                        label="Приоритет"
                        placeholder="Все приоритеты"
                        options={priorities}
                        selected={selectedPriorities}
                        onChange={(values) => updateMany("priority", values)}
                    />

                    {categories.length > 0 && (
                        <MultiSelectDropdown
                            label="Категория"
                            placeholder="Все категории"
                            options={categories}
                            selected={selectedCategories}
                            onChange={(values) => updateMany("category", values)}
                        />
                    )}

                    <MultiSelectDropdown
                        label="Исполнитель"
                        placeholder="Все исполнители"
                        options={assigneeOptions}
                        selected={selectedAgents}
                        onChange={(values) =>
                            updateMany("assigneeId", values)
                        }
                    />

                    <SingleSelectDropdown
                        label="Сортировка"
                        placeholder="Выберите сортировку"
                        value={currentSort}
                        options={[
                            {
                                value: "updated:desc",
                                label: "Недавно обновлённые",
                            },
                            {
                                value: "updated:asc",
                                label: "Давно обновлённые",
                            },
                            {
                                value: "created:desc",
                                label: "Сначала новые",
                            },
                            {
                                value: "created:asc",
                                label: "Сначала старые",
                            },
                            {
                                value: "priority:desc",
                                label: "Приоритет: высокий → низкий",
                            },
                            {
                                value: "priority:asc",
                                label: "Приоритет: низкий → высокий",
                            },
                            {
                                value: "deadline:asc",
                                label: "Ближайший дедлайн",
                            },
                            {
                                value: "deadline:desc",
                                label: "Дальний дедлайн",
                            },
                        ]}
                        onChange={updateSort}
                    />
                </div>
            </section>

            {/* Активные фильтры */}
            {hasFilters && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-(--border) pt-3">
                    <span className="mr-1 text-[11px] text-(--text-muted)">
                        Выбрано:
                    </span>

                    {currentSearch && (
                        <ActiveChip
                            label={`Поиск: ${currentSearch}`}
                            onRemove={() => {
                                clearSearchTimeout();
                                update("search", null);
                            }}
                        />
                    )}

                    {selectedStatuses.map((value) => (
                        <ActiveChip
                            key={`status-${value}`}
                            label={getLabel(statuses, value)}
                            onRemove={() => removeValue("status", value)}
                        />
                    ))}

                    {selectedPriorities.map((value) => (
                        <ActiveChip
                            key={`priority-${value}`}
                            label={getLabel(priorities, value)}
                            onRemove={() => removeValue("priority", value)}
                        />
                    ))}

                    {selectedCategories.map((value) => (
                        <ActiveChip
                            key={`category-${value}`}
                            label={getLabel(categories, value)}
                            onRemove={() => removeValue("category", value)}
                        />
                    ))}

                    {selectedAgents.map((value) => (
                        <ActiveChip
                            key={`assignee-${value}`}
                            label={getLabel(assigneeOptions, value)}
                            onRemove={() => removeValue("assigneeId", value)}
                        />
                    ))}

                    {searchParams.get("categorySlug") && (
                        <ActiveChip
                            label={`Категория: ${searchParams.get("categorySlug")}`}
                            onRemove={() => {
                                const params = new URLSearchParams(
                                    searchParams.toString(),
                                );

                                params.delete("categorySlug");
                                params.delete("page");
                                navigate(params);
                            }}
                        />
                    )}

                    <button
                        type="button"
                        onClick={reset}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--accent)"
                    >
                        <RotateCcw size={12} />
                        Сбросить
                    </button>
                </div>
            )}

            {pending && (
                <div
                    className="flex items-center gap-2 text-xs text-(--text-muted)"
                    aria-live="polite"
                >
                    <span className="size-3 animate-spin rounded-full border-2 border-(--accent) border-t-transparent" />
                    Обновляем список обращений…
                </div>
            )}
        </div>
    );
}

/* =========================================================
   Множественный выбор
   Desktop: dropdown
   Mobile: modal popup с кнопками «Применить» и «Сбросить»
========================================================= */

function MultiSelectDropdown({
    label,
    placeholder,
    options,
    selected,
    onChange,
}: MultiSelectProps) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<string[]>(selected);

    const rootRef = useRef<HTMLDivElement>(null);

    const selectedLabels = options
        .filter((option) => selected.includes(option.value))
        .map((option) => option.label);

    const buttonLabel =
        selectedLabels.length === 0
            ? placeholder
            : selectedLabels.length === 1
              ? selectedLabels[0]
              : `Выбрано: ${selectedLabels.length}`;

    const toggleValue = (value: string) => {
        setDraft((current) =>
            current.includes(value)
                ? current.filter((item) => item !== value)
                : [...current, value],
        );
    };

    const openPopup = () => {
        setDraft(selected);
        setOpen(true);
    };

    const closePopup = () => {
        setOpen(false);
        setDraft(selected);
    };

    const apply = () => {
        onChange(draft);
        setOpen(false);
    };

    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (
                rootRef.current &&
                !rootRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open]);

    return (
        <div ref={rootRef} className="relative min-w-0 space-y-1.5">
            <span className="block text-[11px] font-medium text-(--text-muted)">
                {label}
            </span>

            <button
                type="button"
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={openPopup}
                className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm transition-colors ${
                    open
                        ? "border-(--accent) ring-2 ring-(--accent-dim)"
                        : "border-(--border)"
                } bg-(--bg-secondary) text-(--text-primary) hover:border-(--accent)/50`}
            >
                <span
                    className={`min-w-0 truncate ${
                        selected.length === 0
                            ? "text-(--text-muted)"
                            : "font-medium"
                    }`}
                >
                    {buttonLabel}
                </span>

                <span className="flex shrink-0 items-center gap-2">
                    {selected.length > 0 && (
                        <span className="flex size-5 items-center justify-center rounded-md bg-(--accent-dim) text-[10px] font-bold text-(--accent)">
                            {selected.length}
                        </span>
                    )}

                    <ChevronDown
                        size={15}
                        className="text-(--text-muted)"
                    />
                </span>
            </button>

            {open && (
                <>
                    {/* Desktop dropdown */}
                    <div className="absolute inset-x-0 top-full z-40 mt-1.5 hidden max-h-60 overflow-y-auto rounded-xl border border-(--border) bg-(--bg-card) p-1.5 shadow-xl md:block">
                        {selected.length > 0 && (
                            <button
                                type="button"
                                onClick={() => onChange([])}
                                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-(--accent) transition-colors hover:bg-(--accent-dim)"
                            >
                                Очистить выбор
                                <X size={13} />
                            </button>
                        )}

                        {options.map((option) => {
                            const checked = selected.includes(option.value);

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() =>
                                        onChange(
                                            checked
                                                ? selected.filter(
                                                      (value) =>
                                                          value !== option.value,
                                                  )
                                                : [...selected, option.value],
                                        )
                                    }
                                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                                        checked
                                            ? "bg-(--accent-dim) text-(--accent)"
                                            : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                    }`}
                                >
                                    <span
                                        className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                                            checked
                                                ? "border-(--accent) bg-(--accent) text-(--bg-primary)"
                                                : "border-(--border)"
                                        }`}
                                    >
                                        {checked && <Check size={11} />}
                                    </span>

                                    <span className="min-w-0 flex-1 truncate">
                                        {option.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Mobile popup */}
                    <div
                        className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] md:hidden"
                        onClick={closePopup}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={label}
                            onClick={(event) => event.stopPropagation()}
                            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-(--border) bg-(--bg-card) shadow-2xl"
                        >
                            <div className="flex items-center justify-between border-b border-(--border) px-4 py-4">
                                <div>
                                    <h3 className="text-base font-semibold text-(--text-primary)">
                                        {label}
                                    </h3>
                                    <p className="mt-0.5 text-xs text-(--text-muted)">
                                        Выберите один или несколько вариантов
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closePopup}
                                    aria-label="Закрыть"
                                    className="flex size-9 items-center justify-center rounded-xl text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                >
                                    <X size={19} />
                                </button>
                            </div>

                            <div className="flex-1 space-y-1 overflow-y-auto p-3">
                                {options.map((option) => {
                                    const checked = draft.includes(
                                        option.value,
                                    );

                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            aria-pressed={checked}
                                            onClick={() =>
                                                toggleValue(option.value)
                                            }
                                            className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-colors ${
                                                checked
                                                    ? "bg-(--accent-dim) text-(--accent)"
                                                    : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                            }`}
                                        >
                                            <span
                                                className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${
                                                    checked
                                                        ? "border-(--accent) bg-(--accent) text-(--bg-primary)"
                                                        : "border-(--border)"
                                                }`}
                                            >
                                                {checked && (
                                                    <Check size={13} />
                                                )}
                                            </span>

                                            <span className="min-w-0 flex-1">
                                                {option.label}
                                            </span>
                                        </button>
                                    );
                                })}

                                {options.length === 0 && (
                                    <p className="py-8 text-center text-sm text-(--text-muted)">
                                        Нет доступных вариантов
                                    </p>
                                )}
                            </div>

                            <div className="flex items-center gap-2 border-t border-(--border) p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                                <button
                                    type="button"
                                    onClick={() => setDraft([])}
                                    className="h-11 rounded-xl border border-(--border) px-4 text-sm font-medium text-(--text-secondary) transition-colors hover:bg-(--bg-secondary)"
                                >
                                    Сбросить
                                </button>

                                <button
                                    type="button"
                                    onClick={apply}
                                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-(--accent) px-4 text-sm font-semibold text-(--bg-primary) transition-opacity hover:opacity-90"
                                >
                                    Применить
                                    <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-xs">
                                        {draft.length}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

/* =========================================================
   Одиночный выбор сортировки
   Desktop: dropdown
   Mobile: modal popup
========================================================= */

function SingleSelectDropdown({
    label,
    placeholder,
    value,
    options,
    onChange,
}: SingleSelectProps) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);

    const selected = options.find(
        (option) => option.value === value,
    );

    useEffect(() => {
        if (!open) return;

        const handlePointerDown = (event: PointerEvent) => {
            if (
                rootRef.current &&
                !rootRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open]);

    return (
        <div ref={rootRef} className="relative min-w-0 space-y-1.5">
            <span className="block text-[11px] font-medium text-(--text-muted)">
                {label}
            </span>

            <button
                type="button"
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={() => setOpen(true)}
                className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm transition-colors ${
                    open
                        ? "border-(--accent) ring-2 ring-(--accent-dim)"
                        : "border-(--border)"
                } bg-(--bg-secondary) text-(--text-primary) hover:border-(--accent)/50`}
            >
                <span
                    className={`min-w-0 truncate ${
                        selected ? "font-medium" : "text-(--text-muted)"
                    }`}
                >
                    {selected?.label ?? placeholder}
                </span>

                <ChevronDown
                    size={15}
                    className="shrink-0 text-(--text-muted)"
                />
            </button>

            {open && (
                <>
                    {/* Desktop dropdown */}
                    <div className="absolute inset-x-0 top-full z-40 mt-1.5 hidden max-h-60 overflow-y-auto rounded-xl border border-(--border) bg-(--bg-card) p-1.5 shadow-xl md:block">
                        {options.map((option) => {
                            const checked = option.value === value;

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        onChange(option.value);
                                        setOpen(false);
                                    }}
                                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                                        checked
                                            ? "bg-(--accent-dim) font-medium text-(--accent)"
                                            : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                    }`}
                                >
                                    <span className="min-w-0 flex-1">
                                        {option.label}
                                    </span>

                                    {checked && <Check size={15} />}
                                </button>
                            );
                        })}
                    </div>

                    {/* Mobile popup */}
                    <div
                        className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] md:hidden"
                        onClick={() => setOpen(false)}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label={label}
                            onClick={(event) => event.stopPropagation()}
                            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-(--border) bg-(--bg-card) shadow-2xl"
                        >
                            <div className="flex items-center justify-between border-b border-(--border) px-4 py-4">
                                <div>
                                    <h3 className="text-base font-semibold text-(--text-primary)">
                                        {label}
                                    </h3>
                                    <p className="mt-0.5 text-xs text-(--text-muted)">
                                        Выберите вариант сортировки
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    aria-label="Закрыть"
                                    className="flex size-9 items-center justify-center rounded-xl text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                >
                                    <X size={19} />
                                </button>
                            </div>

                            <div className="space-y-1 overflow-y-auto p-3">
                                {options.map((option) => {
                                    const checked = option.value === value;

                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            aria-pressed={checked}
                                            onClick={() => {
                                                onChange(option.value);
                                                setOpen(false);
                                            }}
                                            className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-colors ${
                                                checked
                                                    ? "bg-(--accent-dim) font-medium text-(--accent)"
                                                    : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                            }`}
                                        >
                                            <span className="min-w-0 flex-1">
                                                {option.label}
                                            </span>

                                            {checked && (
                                                <Check
                                                    size={17}
                                                    className="shrink-0"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

/* =========================================================
   Активный фильтр
========================================================= */

function ActiveChip({
    label,
    onRemove,
}: {
    label: string;
    onRemove: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onRemove}
            title={`Убрать фильтр: ${label}`}
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-(--accent)/25 bg-(--accent-dim) px-2.5 py-1.5 text-xs font-medium text-(--accent) transition-colors hover:border-(--accent)/50"
        >
            <span className="truncate">{label}</span>
            <X size={12} className="shrink-0" />
        </button>
    );
}

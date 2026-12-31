// src/components/admin/PostSettingsFields.tsx
"use client";

import {
    type ChangeEvent,
    type RefObject,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
    FileText,
    Tag,
    Image as ImageIcon,
    Upload,
    Trash2,
    Loader2,
    Search,
    ChevronDown,
    Check,
    X,
} from "lucide-react";

type Category = {
    id: number;
    name: string;
    documentId?: string;
    slug?: string;
};

type PostStatus = "draft" | "published";

type DropdownOption = {
    value: string;
    label: string;
    description?: string;
};

type DropdownPosition = {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: "top" | "bottom";
};

const MOBILE_QUERY = "(max-width: 1023px)";

const subscribeMounted = () => () => {};

const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

const getMobileMediaQuery = () => window.matchMedia(MOBILE_QUERY);

const subscribeMobile = (callback: () => void) => {
    const media = getMobileMediaQuery();

    media.addEventListener("change", callback);

    return () => media.removeEventListener("change", callback);
};

const getMobileSnapshot = () => getMobileMediaQuery().matches;
const getServerMobileSnapshot = () => false;

export type PostSettingsFieldsProps = {
    categories: Category[];
    categoryId: number | null;
    setCategoryId: (id: number | null) => void;
    postStatus: PostStatus;
    setPostStatus: (status: PostStatus) => void;
    excerpt: string;
    setExcerpt: (text: string) => void;
    featuredImagePreview: string | null;
    isEditingCover: boolean;
    onCoverEdit: () => void;
    onCoverRemove: () => void;
    onCoverSelect: (e: ChangeEvent<HTMLInputElement>) => void;
    fileInputRef: RefObject<HTMLInputElement | null>;
    isDisabled: boolean;
    inputClass: string;
};

/* =========================================================
   CUSTOM DROPDOWN — единый стиль с Organizations
========================================================= */

function CustomDropdown({
    value,
    options,
    onChange,
    ariaLabel,
    disabled = false,
}: {
    value: string;
    options: DropdownOption[];
    onChange: (value: string) => void;
    ariaLabel: string;
    disabled?: boolean;
}) {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [position, setPosition] = useState<DropdownPosition | null>(null);

    const mounted = useSyncExternalStore(
        subscribeMounted,
        getMountedSnapshot,
        getServerMountedSnapshot,
    );

    const isMobile = useSyncExternalStore(
        subscribeMobile,
        getMobileSnapshot,
        getServerMobileSnapshot,
    );

    const selectedOption = options.find((option) => option.value === value);

    const filteredOptions = useMemo(() => {
        const normalized = search.trim().toLocaleLowerCase();

        if (!normalized) return options;

        return options.filter((option) => {
            return (
                option.label.toLocaleLowerCase().includes(normalized) ||
                option.description?.toLocaleLowerCase().includes(normalized)
            );
        });
    }, [options, search]);

    const close = useCallback(() => {
        setOpen(false);
        setSearch("");
        setPosition(null);
    }, []);

    const updatePosition = useCallback(() => {
        if (!triggerRef.current || isMobile) return;

        const rect = triggerRef.current.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const margin = 12;
        const gap = 8;

        const width = Math.max(rect.width, 200);
        const left = Math.max(
            margin,
            Math.min(rect.left, viewportWidth - width - margin),
        );

        const spaceBelow = viewportHeight - rect.bottom - margin - gap;
        const spaceAbove = rect.top - margin - gap;
        const placement =
            spaceBelow >= Math.min(280, spaceAbove) || spaceBelow >= spaceAbove
                ? "bottom"
                : "top";

        const availableHeight = Math.max(
            120,
            placement === "bottom" ? spaceBelow : spaceAbove,
        );
        const maxHeight = Math.min(320, availableHeight);
        const top =
            placement === "bottom"
                ? rect.bottom + gap
                : Math.max(margin, rect.top - gap - maxHeight);

        setPosition({
            top,
            left,
            width: Math.min(width, viewportWidth - margin * 2),
            maxHeight,
            placement,
        });
    }, [isMobile]);

    useEffect(() => {
        if (!open) return;

        if (!isMobile) updatePosition();

        const handlePointerDown = (event: PointerEvent) => {
            const target = event.target as Node;

            if (
                triggerRef.current?.contains(target) ||
                menuRef.current?.contains(target)
            ) {
                return;
            }

            close();
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                close();
                triggerRef.current?.focus();
            }
        };

        const handleViewportChange = () => {
            if (!isMobile) updatePosition();
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        window.addEventListener("resize", handleViewportChange);
        window.addEventListener("scroll", handleViewportChange, true);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("resize", handleViewportChange);
            window.removeEventListener("scroll", handleViewportChange, true);
        };
    }, [open, isMobile, updatePosition, close]);

    useEffect(() => {
        if (!open || !isMobile) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open, isMobile]);

    useEffect(() => {
        if (!open) return;

        const frame = requestAnimationFrame(() => {
            searchRef.current?.focus();
        });

        return () => cancelAnimationFrame(frame);
    }, [open]);

    const selectOption = (optionValue: string) => {
        onChange(optionValue);
        close();
    };

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                aria-label={ariaLabel}
                aria-haspopup="listbox"
                aria-expanded={open}
                disabled={disabled}
                onClick={() => {
                    if (open) close();
                    else setOpen(true);
                }}
                className="
          group flex h-11 w-full min-w-0 items-center justify-between gap-3
          rounded-xl border border-(--border)
          bg-(--bg-secondary) px-3.5
          text-left text-sm text-(--text-primary)
          outline-none transition-all duration-200
          hover:border-(--accent)/50
          focus:border-(--accent)
          focus:ring-2 focus:ring-(--accent)/15
          disabled:cursor-not-allowed disabled:opacity-50
        "
            >
                <span className="min-w-0 truncate">
                    {selectedOption?.label ?? "Выберите значение"}
                </span>

                <ChevronDown
                    className={`
            h-4 w-4 shrink-0 text-(--text-muted)
            transition-transform duration-200
            ${open ? "rotate-180 text-(--accent)" : ""}
          `}
                />
            </button>

            {mounted &&
                open &&
                createPortal(
                    isMobile ? (
                        <div className="fixed inset-0 z-[9999] flex items-end">
                            <button
                                type="button"
                                aria-label="Закрыть список"
                                onClick={close}
                                className="
                  absolute inset-0 bg-black/50
                  animate-in fade-in duration-200
                "
                            />

                            <div
                                ref={menuRef}
                                role="dialog"
                                aria-modal="true"
                                aria-label={ariaLabel}
                                className="
                  relative z-10 flex max-h-[85dvh] w-full flex-col
                  overflow-hidden rounded-t-3xl
                  border border-(--border)
                  bg-(--bg-card) shadow-2xl
                  animate-in slide-in-from-bottom duration-200
                  pb-[env(safe-area-inset-bottom)]
                "
                            >
                                <div className="flex shrink-0 items-center justify-between border-b border-(--border) px-4 py-4">
                                    <div>
                                        <h3 className="text-base font-semibold text-(--text-primary)">
                                            {ariaLabel}
                                        </h3>
                                        <p className="mt-0.5 text-xs text-(--text-muted)">
                                            Выберите нужный вариант
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={close}
                                        aria-label="Закрыть"
                                        className="
                      flex h-9 w-9 items-center justify-center
                      rounded-xl text-(--text-muted)
                      transition-colors hover:bg-(--bg-secondary)
                      hover:text-(--text-primary)
                    "
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                <div className="shrink-0 p-3">
                                    <div className="relative">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />
                                        <input
                                            ref={searchRef}
                                            type="search"
                                            value={search}
                                            onChange={(event) =>
                                                setSearch(event.target.value)
                                            }
                                            placeholder="Поиск..."
                                            className="
                        h-11 w-full rounded-xl border border-(--border)
                        bg-(--bg-secondary) pl-10 pr-3 text-sm
                        text-(--text-primary) outline-none transition-colors
                        placeholder:text-(--text-muted)
                        focus:border-(--accent)
                        focus:ring-2 focus:ring-(--accent)/15
                      "
                                        />
                                    </div>
                                </div>

                                <div
                                    role="listbox"
                                    aria-label={ariaLabel}
                                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3"
                                >
                                    {filteredOptions.length === 0 ? (
                                        <div className="py-8 text-center text-sm text-(--text-muted)">
                                            Ничего не найдено
                                        </div>
                                    ) : (
                                        filteredOptions.map((option) => {
                                            const selected =
                                                option.value === value;

                                            return (
                                                <button
                                                    key={option.value}
                                                    type="button"
                                                    role="option"
                                                    aria-selected={selected}
                                                    onClick={() =>
                                                        selectOption(
                                                            option.value,
                                                        )
                                                    }
                                                    className={`
                            mb-1 flex min-h-12 w-full items-center
                            justify-between gap-3 rounded-xl px-3.5 py-3
                            text-left transition-colors
                            ${
                                selected
                                    ? "bg-(--accent-dim) text-(--accent)"
                                    : "text-(--text-primary) hover:bg-(--bg-secondary)"
                            }
                          `}
                                                >
                                                    <span className="min-w-0">
                                                        <span className="block text-sm font-medium">
                                                            {option.label}
                                                        </span>
                                                        {option.description && (
                                                            <span className="mt-0.5 block text-xs text-(--text-muted)">
                                                                {
                                                                    option.description
                                                                }
                                                            </span>
                                                        )}
                                                    </span>
                                                    {selected && (
                                                        <Check className="h-4 w-4 shrink-0 text-(--accent)" />
                                                    )}
                                                </button>
                                            );
                                        })
                                    )}
                                </div>

                                <div className="shrink-0 border-t border-(--border) p-3">
                                    <button
                                        type="button"
                                        onClick={close}
                                        className="
                      h-11 w-full rounded-xl bg-(--accent) px-4
                      text-sm font-semibold text-white
                      transition-opacity hover:opacity-90
                    "
                                    >
                                        Готово
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div
                            ref={menuRef}
                            role="listbox"
                            aria-label={ariaLabel}
                            style={
                                position
                                    ? {
                                          position: "fixed",
                                          top: position.top,
                                          left: position.left,
                                          width: position.width,
                                          maxHeight: position.maxHeight,
                                      }
                                    : {
                                          position: "fixed",
                                          top: -1000,
                                          left: -1000,
                                          width: 200,
                                          maxHeight: 320,
                                      }
                            }
                            className="
                z-[9999] overflow-hidden rounded-xl
                border border-(--border) bg-(--bg-card)
                shadow-xl shadow-black/15
                animate-in fade-in zoom-in-95 duration-150
              "
                        >
                            <div className="border-b border-(--border) p-2">
                                <div className="relative">
                                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-(--text-muted)" />
                                    <input
                                        ref={searchRef}
                                        type="search"
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        placeholder="Поиск..."
                                        className="
                      h-9 w-full rounded-lg bg-(--bg-secondary)
                      pl-8 pr-2 text-xs text-(--text-primary)
                      outline-none transition-colors
                      placeholder:text-(--text-muted)
                      focus:ring-1 focus:ring-(--accent)/40
                    "
                                    />
                                </div>
                            </div>

                            <div className="max-h-[260px] overflow-y-auto overscroll-contain p-1.5">
                                {filteredOptions.length === 0 ? (
                                    <div className="px-3 py-6 text-center text-xs text-(--text-muted)">
                                        Ничего не найдено
                                    </div>
                                ) : (
                                    filteredOptions.map((option) => {
                                        const selected = option.value === value;

                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                role="option"
                                                aria-selected={selected}
                                                onClick={() =>
                                                    selectOption(option.value)
                                                }
                                                className={`
                          flex w-full items-center justify-between gap-3
                          rounded-lg px-3 py-2.5 text-left transition-colors
                          ${
                              selected
                                  ? "bg-(--accent-dim) text-(--accent)"
                                  : "text-(--text-primary) hover:bg-(--bg-secondary)"
                          }
                        `}
                                            >
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium">
                                                        {option.label}
                                                    </span>
                                                    {option.description && (
                                                        <span className="mt-0.5 block truncate text-xs text-(--text-muted)">
                                                            {option.description}
                                                        </span>
                                                    )}
                                                </span>
                                                {selected && (
                                                    <Check className="h-4 w-4 shrink-0 text-(--accent)" />
                                                )}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    ),
                    document.body,
                )}
        </>
    );
}

export function PostSettingsFields({
    categories,
    categoryId,
    setCategoryId,
    postStatus,
    setPostStatus,
    excerpt,
    setExcerpt,
    featuredImagePreview,
    isEditingCover,
    onCoverEdit,
    onCoverRemove,
    onCoverSelect,
    fileInputRef,
    isDisabled,
    inputClass,
}: PostSettingsFieldsProps) {
    const statusOptions: DropdownOption[] = [
        { value: "published", label: "Опубликовать" },
        { value: "draft", label: "Черновик" },
    ];

    const categoryOptions: DropdownOption[] = [
        { value: "", label: "Без категории" },
        ...categories.map((category) => ({
            value: String(category.id),
            label: category.name,
        })),
    ];

    return (
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:gap-6 sm:p-5 lg:grid-cols-1">
            {/* Статус публикации */}
            <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Публикация
                </label>
                <CustomDropdown
                    value={postStatus}
                    options={statusOptions}
                    onChange={(value) => setPostStatus(value as PostStatus)}
                    ariaLabel="Публикация"
                    disabled={isDisabled}
                />
            </div>

            {/* Категория */}
            <div className="space-y-2">
                <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <Tag className="h-3 w-3" /> Категория
                </label>
                <CustomDropdown
                    value={categoryId === null ? "" : String(categoryId)}
                    options={categoryOptions}
                    onChange={(value) =>
                        setCategoryId(value ? Number(value) : null)
                    }
                    ariaLabel="Категория"
                    disabled={isDisabled}
                />
            </div>

            {/* Краткое описание */}
            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
                <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <FileText className="h-3 w-3" /> Краткое описание
                </label>
                <textarea
                    id="excerpt"
                    value={excerpt}
                    onChange={(event) => setExcerpt(event.target.value)}
                    className={`${inputClass} min-h-[100px] resize-y`}
                    disabled={isDisabled}
                    placeholder="Пара предложений о чём пост..."
                    maxLength={300}
                />
                <p className="text-right text-xs text-[var(--text-muted)]">
                    {excerpt.length}/300
                </p>
            </div>

            {/* Обложка */}
            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
                <label className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    <ImageIcon className="h-3 w-3" /> Обложка
                </label>

                {featuredImagePreview ? (
                    <div className="group relative overflow-hidden rounded-lg border border-[var(--border)]">
                        <img
                            src={featuredImagePreview}
                            alt="Cover"
                            className="h-40 w-full cursor-pointer object-cover transition-opacity hover:opacity-90"
                            onClick={onCoverEdit}
                        />
                        {isEditingCover && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                                <Loader2 className="h-6 w-6 animate-spin text-white" />
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={(event) => {
                                event.stopPropagation();
                                onCoverRemove();
                            }}
                            disabled={isDisabled}
                            aria-label="Удалить обложку"
                            className="
                absolute right-2 top-2 rounded-md bg-red-500 p-1.5
                text-white opacity-100 transition-colors hover:bg-red-600
                sm:opacity-0 sm:group-hover:opacity-100
                disabled:cursor-not-allowed disabled:opacity-50
              "
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isDisabled}
                        className="
              group w-full rounded-lg border-2 border-dashed
              border-[var(--border)] p-4 text-center
              transition-colors hover:border-[var(--accent)]
              hover:bg-[var(--accent-dim)] sm:p-6
              disabled:cursor-not-allowed disabled:opacity-50
            "
                    >
                        <Upload className="mx-auto mb-2 h-6 w-6 text-[var(--text-muted)] group-hover:text-[var(--accent)]" />
                        <p className="text-xs text-[var(--text-secondary)]">
                            Загрузить обложку
                        </p>
                    </button>
                )}

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={onCoverSelect}
                    className="hidden"
                    disabled={isDisabled}
                />
            </div>
        </div>
    );
}

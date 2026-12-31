"use client";

import { useRouter } from "next/navigation";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
    ArrowLeft,
    Activity,
    Search,
    X,
    CheckCircle2,
    Pencil,
    Trash2,
    UserCog,
    MessageSquare,
    ChevronDown,
    CalendarDays,
    Check,
    ArrowRight,
} from "lucide-react";
import { UnifiedPagination } from "@/components/ui/UnifiedPagination";
import {
    dayKey,
    formatDayGroupLabel,
    formatFullDateTime,
    formatRelativeTime,
} from "@/lib/format-time";

type ActivityItem = {
    uuid: string;
    action: string;
    target_type: string;
    target_id: string | number | null;
    created_at: string;
    meta: unknown;
    actor?: {
        full_name?: string | null;
        username?: string | null;
    } | null;
};

type ActivityChange = {
    field: string;
    label?: string;
    oldValue?: unknown;
    newValue?: unknown;
};

type ActivityHistoryClientProps = {
    initialTargetType?: string;
    initialAction?: string;
    initialPage?: number;
};

const PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MAX_SEARCH_LENGTH = 200;

const DATE_INPUT_CLASS =
    "h-11 w-full min-w-0 rounded-xl border border-(--border) bg-(--bg-secondary) px-3 text-sm text-(--text-primary) outline-none transition-colors focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15";

type DropdownOption = {
    value: string;
    label: string;
    description?: string;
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

type DropdownPosition = {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: "top" | "bottom";
};

function CustomDropdown({
    value,
    options,
    onChange,
    ariaLabel,
}: {
    value: string;
    options: DropdownOption[];
    onChange: (value: string) => void;
    ariaLabel: string;
}) {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const [open, setOpen] = useState(false);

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

    const [search, setSearch] = useState("");
    const [position, setPosition] = useState<DropdownPosition | null>(null);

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

/* ---------- Словари ---------- */

const ACTION_LABELS: Record<string, string> = {
    create: "Создание",
    update: "Изменение",
    delete: "Удаление",
    status_change: "Смена статуса",
    assign: "Назначение",
    comment: "Комментарий",
};

const ACTION_VERBS: Record<string, string> = {
    create: "создал(а)",
    update: "изменил(а)",
    delete: "удалил(а)",
    status_change: "сменил(а) статус",
    assign: "назначил(а)",
    comment: "оставил(а) комментарий",
};

const ACTION_ICONS: Record<string, typeof Activity> = {
    create: CheckCircle2,
    update: Pencil,
    delete: Trash2,
    status_change: Activity,
    assign: UserCog,
    comment: MessageSquare,
};

const TARGET_LABELS: Record<string, string> = {
    ticket: "Заявка",
    post: "Пост",
    announcement: "Оповещение",
    user: "Учётная запись",
    settings: "Настройки",
    site: "Сайт",
};

const TARGET_ACCUSATIVE: Record<string, string> = {
    ticket: "заявку",
    post: "пост",
    announcement: "оповещение",
    user: "учётную запись",
    settings: "настройки",
    site: "сайт",
};

const TARGET_ROUTES: Record<string, (id: string | number) => string> = {
    ticket: (id) => `/admin/tickets/${id}`,
    post: (id) => `/admin/posts/${id}`,
    announcement: (id) => `/admin/announcements/${id}`,
};

const ACTION_STYLES: Record<string, { badge: string; icon: string }> = {
    create: {
        badge: "bg-(--accent-dim) text-(--accent)",
        icon: "bg-(--accent-dim) text-(--accent)",
    },
    update: {
        badge: "bg-yellow-500/10 text-yellow-500",
        icon: "bg-yellow-500/10 text-yellow-500",
    },
    delete: {
        badge: "bg-red-500/10 text-red-500",
        icon: "bg-red-500/10 text-red-500",
    },
    status_change: {
        badge: "bg-blue-500/10 text-blue-500",
        icon: "bg-blue-500/10 text-blue-500",
    },
    assign: {
        badge: "bg-purple-500/10 text-purple-500",
        icon: "bg-purple-500/10 text-purple-500",
    },
    comment: {
        badge: "bg-(--bg-secondary) text-(--text-secondary)",
        icon: "bg-(--bg-secondary) text-(--text-secondary)",
    },
};

const DEFAULT_ACTION_STYLE = {
    badge: "bg-(--bg-secondary) text-(--text-secondary)",
    icon: "bg-(--bg-secondary) text-(--text-secondary)",
};

const FIELD_LABELS: Record<string, string> = {
    username: "Логин",
    full_name: "ФИО",
    email: "Электронная почта",
    phone: "Телефон",
    password: "Пароль",
    blocked: "Блокировка",
    role: "Роль",
    title: "Название",
    description: "Описание",
    status: "Статус",
    priority: "Приоритет",
    category: "Категория",
    assigned_to: "Ответственный",
    content: "Содержание",
    isInternal: "Внутренний комментарий",

    // Настройки сайта
    siteName: "Название сайта",
    language: "Язык",
    siteLocale: "Язык публичного сайта",
    adminLocale: "Язык админки",
    timezone: "Часовой пояс",
    contactEmail: "Контактный email",
    contactEmails: "Контактные email-адреса",
    contactPhone: "Контактный телефон",
    contactPhones: "Контактные телефоны",
    address: "Адрес",
    addresses: "Адреса",
    workHours: "Часы работы",
    socialLinks: "Социальные ссылки",
    seoTitle: "SEO Title",
    seoDescription: "SEO Description",
    seoKeywords: "SEO Keywords",
    ogImageUrl: "OG Image URL",
    ogImageSvg: "OG Image SVG",
    robots: "Robots",
    analyticsGaId: "Google Analytics ID",
    analyticsYmId: "Yandex Metrika ID",
    notificationEmails: "Email для уведомлений",
    logoLightUrl: "Логотип (светлая тема)",
    logoDarkUrl: "Логотип (тёмная тема)",
    faviconUrl: "Favicon URL",
    faviconSvg: "Favicon SVG",
    social_options: "Список соцсетей",
};

/* ---------- Утилиты ---------- */

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatActivityValue(value: unknown): string {
    if (value === null || value === undefined || value === "") {
        return "Не указано";
    }

    if (typeof value === "boolean") {
        return value ? "Да" : "Нет";
    }

    if (Array.isArray(value)) {
        return value
            .map((item) => {
                if (isRecord(item)) {
                    const entries = Object.entries(item).filter(
                        ([, v]) => v !== null && v !== undefined && v !== "",
                    );
                    return entries
                        .map(
                            ([k, v]) =>
                                `${FIELD_LABELS[k] ?? k}: ${formatActivityValue(v)}`,
                        )
                        .join(" · ");
                }
                return formatActivityValue(item);
            })
            .join("; ");
    }

    if (typeof value === "object") {
        return Object.entries(value as Record<string, unknown>)
            .map(([key, nestedValue]) => {
                return `${FIELD_LABELS[key] ?? key}: ${formatActivityValue(nestedValue)}`;
            })
            .join(" · ");
    }

    return String(value);
}

function getActivityChanges(meta: unknown): ActivityChange[] {
    if (!isRecord(meta) || !Array.isArray(meta.changes)) {
        return [];
    }

    return meta.changes.filter(
        (change): change is ActivityChange =>
            isRecord(change) &&
            typeof change.field === "string" &&
            ("oldValue" in change || "newValue" in change),
    );
}

function getActivitySnapshot(
    meta: unknown,
): Array<{ label: string; value: string }> {
    if (!isRecord(meta)) return [];

    const ignoredFields = new Set([
        "changes",
        "changedFields",
        "username",
        "full_name",
    ]);

    return Object.entries(meta)
        .filter(([key, value]) => {
            return (
                !ignoredFields.has(key) &&
                value !== null &&
                value !== undefined &&
                value !== ""
            );
        })
        .map(([key, value]) => ({
            label: FIELD_LABELS[key] ?? key,
            value: formatActivityValue(value),
        }));
}

function getLegacyChangedFields(meta: unknown): string[] {
    if (!isRecord(meta) || !Array.isArray(meta.changedFields)) {
        return [];
    }

    return meta.changedFields.filter(
        (field): field is string => typeof field === "string",
    );
}

function buildQuery(params: {
    page: number;
    targetType: string;
    action: string;
    dateFrom: string;
    dateTo: string;
    search?: string;
}): string {
    const query = new URLSearchParams({
        page: String(params.page),
        pageSize: String(Math.min(PAGE_SIZE, MAX_PAGE_SIZE)),
    });

    if (params.targetType) query.set("targetType", params.targetType);
    if (params.action) query.set("action", params.action);
    if (params.dateFrom) query.set("dateFrom", params.dateFrom);
    if (params.dateTo) query.set("dateTo", params.dateTo);
    if (params.search) query.set("search", params.search);

    return query.toString();
}

/* ---------- Компонент ---------- */

export function ActivityHistoryClient({
    initialTargetType = "",
    initialAction = "",
    initialPage = 1,
}: ActivityHistoryClientProps = {}) {
    const router = useRouter();

    const [items, setItems] = useState<ActivityItem[]>([]);
    const [page, setPage] = useState(Math.max(1, initialPage));
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    const [targetType, setTargetType] = useState(initialTargetType);
    const [action, setAction] = useState(initialAction);

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const debouncedSearchRef = useRef(debouncedSearch);

    const [activeFilter, setActiveFilter] = useState<"period" | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            const next = search.trim().slice(0, MAX_SEARCH_LENGTH);

            if (debouncedSearchRef.current === next) return;

            debouncedSearchRef.current = next;
            setPage(1);
            setDebouncedSearch(next);
        }, 300);

        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        if (!activeFilter) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setActiveFilter(null);
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [activeFilter]);

    useEffect(() => {
        const query = buildQuery({
            page,
            targetType,
            action,
            dateFrom,
            dateTo,
            search: debouncedSearch,
        });

        window.history.replaceState(
            null,
            "",
            `${window.location.pathname}?${query}`,
        );
    }, [page, targetType, action, dateFrom, dateTo, debouncedSearch]);

    useEffect(() => {
        const controller = new AbortController();

        const load = async () => {
            setIsLoading(true);
            setError(null);

            const query = buildQuery({
                page,
                targetType,
                action,
                dateFrom,
                dateTo,
                search: debouncedSearch,
            });

            try {
                const response = await fetch(`/api/activity?${query}`, {
                    signal: controller.signal,
                });

                if (response.status === 401) {
                    router.push("/login?from=/admin/activity");
                    return;
                }

                if (response.status === 403) {
                    router.push("/admin");
                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        `HTTP ${response.status} ${response.statusText}`,
                    );
                }

                const responseText = await response.text();

                if (!responseText) {
                    setItems([]);
                    setTotalPages(1);
                    setTotal(0);
                    return;
                }

                const result = JSON.parse(responseText);

                setItems(result.data ?? []);
                setTotalPages(result.meta?.totalPages ?? 1);

                const resolvedTotal =
                    typeof result.meta?.total === "number"
                        ? result.meta.total
                        : result.meta?.totalPages
                          ? (result.meta.totalPages - 1) * PAGE_SIZE +
                            (result.data?.length ?? 0)
                          : (result.data?.length ?? 0);

                setTotal(resolvedTotal);

                const serverPage = result.meta?.page;

                if (typeof serverPage === "number" && serverPage !== page) {
                    setPage(serverPage);
                }
            } catch (err) {
                if (err instanceof DOMException && err.name === "AbortError") {
                    return;
                }

                console.error("Failed to load activity:", err);

                setError("Не удалось загрузить историю активности");
                setItems([]);
                setTotalPages(1);
                setTotal(0);
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        };

        load();

        return () => controller.abort();
    }, [page, targetType, action, dateFrom, dateTo, debouncedSearch, router]);

    const hasFilters = useMemo(
        () =>
            Boolean(
                debouncedSearch || targetType || action || dateFrom || dateTo,
            ),
        [debouncedSearch, targetType, action, dateFrom, dateTo],
    );

    const resetFilters = () => {
        setSearch("");
        debouncedSearchRef.current = "";
        setDebouncedSearch("");
        setTargetType("");
        setAction("");
        setDateFrom("");
        setDateTo("");
        setPage(1);
    };

    const grouped = useMemo(() => {
        const groups: {
            key: string;
            label: string;
            items: ActivityItem[];
        }[] = [];

        for (const item of items) {
            const date = new Date(item.created_at);
            const key = dayKey(date);
            const lastGroup = groups[groups.length - 1];

            if (!lastGroup || lastGroup.key !== key) {
                groups.push({
                    key,
                    label: formatDayGroupLabel(date),
                    items: [],
                });
            }

            groups[groups.length - 1].items.push(item);
        }

        return groups;
    }, [items]);

    const handlePageChange = (nextPage: number) => {
        setPage(nextPage);

        const element = document.getElementById("activity-list");

        if (element) {
            element.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
        } else {
            window.scrollTo({
                top: 0,
                behavior: "smooth",
            });
        }
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg-primary)">
            <header className="shrink-0 border-b border-(--border) bg-(--bg-card)">
                <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center px-3 py-2 sm:h-20 sm:px-6 sm:py-0">
                    <div className="flex w-full min-w-0 items-center gap-2 sm:gap-3">
                        <Link
                            href="/admin"
                            className="shrink-0 p-1 text-(--text-muted) transition-colors hover:text-(--text-primary)"
                            aria-label="Назад"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Link>

                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim) sm:h-12 sm:w-12">
                            <Activity className="h-4 w-4 text-(--accent) sm:h-6 sm:w-6" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="truncate text-sm font-bold text-(--text-primary) sm:text-xl">
                                История активности
                            </h1>

                            <p className="truncate text-[10px] text-(--text-secondary) sm:text-sm">
                                Все действия пользователей и системы
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <main
                className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain px-3 py-4 touch-pan-y sm:px-6 sm:py-6 lg:py-8"
                style={{ WebkitOverflowScrolling: "touch" }}
            >
                <div className="mx-auto w-full max-w-6xl">
                    <section className="mb-4 rounded-2xl border border-(--border) bg-(--bg-card) p-3 shadow-sm sm:mb-6 sm:p-5">
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim)">
                                    <Search className="h-4 w-4 text-(--accent)" />
                                </div>

                                <div className="min-w-0">
                                    <h2 className="text-sm font-semibold text-(--text-primary)">
                                        Фильтрация событий
                                    </h2>
                                    <p className="text-[11px] text-(--text-muted)">
                                        Настройте параметры поиска
                                    </p>
                                </div>
                            </div>

                            {hasFilters && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="shrink-0 rounded-lg px-2.5 py-2 text-xs font-medium text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                >
                                    Сбросить
                                </button>
                            )}
                        </div>

                        <div className="relative mb-4 min-w-0">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />

                            <input
                                type="search"
                                value={search}
                                maxLength={MAX_SEARCH_LENGTH}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Поиск по действиям, пользователям, объектам..."
                                aria-label="Поиск по истории активности"
                                className={`
                  h-11 w-full min-w-0 rounded-xl border border-(--border)
                  bg-(--bg-secondary) pl-10 text-sm text-(--text-primary)
                  outline-none transition-colors placeholder:text-(--text-muted)
                  focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15
                  ${search ? "pr-10" : "pr-4"}
                `}
                            />

                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch("")}
                                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--bg-card) hover:text-(--text-primary)"
                                    aria-label="Очистить поиск"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>

                        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                            <label className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-xs font-medium text-(--text-secondary)">
                                    Объект
                                </span>

                                <CustomDropdown
                                    value={targetType}
                                    options={[
                                        { value: "", label: "Все объекты" },
                                        { value: "ticket", label: "Заявки" },
                                        { value: "post", label: "Посты" },
                                        {
                                            value: "announcement",
                                            label: "Оповещения",
                                        },
                                        {
                                            value: "user",
                                            label: "Учётные записи",
                                        },
                                        {
                                            value: "settings",
                                            label: "Настройки",
                                        },
                                        { value: "site", label: "Сайт" },
                                    ]}
                                    onChange={(value) => {
                                        setTargetType(value);
                                        setPage(1);
                                    }}
                                    ariaLabel="Фильтр по объекту"
                                />
                            </label>

                            <label className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-xs font-medium text-(--text-secondary)">
                                    Действие
                                </span>

                                <CustomDropdown
                                    value={action}
                                    options={[
                                        { value: "", label: "Все действия" },
                                        ...Object.entries(ACTION_LABELS).map(
                                            ([value, label]) => ({
                                                value,
                                                label,
                                            }),
                                        ),
                                    ]}
                                    onChange={(value) => {
                                        setAction(value);
                                        setPage(1);
                                    }}
                                    ariaLabel="Фильтр по действию"
                                />
                            </label>
                        </div>

                        <button
                            type="button"
                            onClick={() => setActiveFilter("period")}
                            className={`
                mt-3 flex min-h-11 w-full items-center justify-between gap-3
                rounded-xl border px-3 py-2.5 text-left transition-colors lg:hidden
                ${
                    dateFrom || dateTo
                        ? "border-(--accent)/50 bg-(--accent-dim)"
                        : "border-(--border) bg-(--bg-secondary) hover:border-(--accent)/40"
                }
              `}
                        >
                            <span className="flex min-w-0 items-center gap-2">
                                <CalendarDays
                                    className={`h-4 w-4 shrink-0 ${
                                        dateFrom || dateTo
                                            ? "text-(--accent)"
                                            : "text-(--text-muted)"
                                    }`}
                                />

                                <span className="min-w-0">
                                    <span className="block text-[10px] font-medium text-(--text-muted)">
                                        Период событий
                                    </span>

                                    <span
                                        className={`block truncate text-xs font-semibold ${
                                            dateFrom || dateTo
                                                ? "text-(--accent)"
                                                : "text-(--text-primary)"
                                        }`}
                                    >
                                        {dateFrom || dateTo
                                            ? `${dateFrom || "Начало"} — ${dateTo || "Сейчас"}`
                                            : "За всё время"}
                                    </span>
                                </span>
                            </span>

                            <ChevronDown className="h-4 w-4 shrink-0 text-(--text-muted)" />
                        </button>

                        <div className="mt-4 hidden border-t border-(--border) pt-4 lg:block">
                            <div className="mb-3 text-xs font-medium text-(--text-secondary)">
                                Период событий
                            </div>

                            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
                                <label className="flex min-w-0 flex-col gap-1.5">
                                    <span className="text-xs text-(--text-muted)">
                                        С даты и времени
                                    </span>

                                    <input
                                        type="datetime-local"
                                        value={dateFrom}
                                        max={dateTo || undefined}
                                        onChange={(event) => {
                                            setDateFrom(event.target.value);
                                            setPage(1);
                                        }}
                                        className={DATE_INPUT_CLASS}
                                    />
                                </label>

                                <label className="flex min-w-0 flex-col gap-1.5">
                                    <span className="text-xs text-(--text-muted)">
                                        По дату и время
                                    </span>

                                    <input
                                        type="datetime-local"
                                        value={dateTo}
                                        min={dateFrom || undefined}
                                        onChange={(event) => {
                                            setDateTo(event.target.value);
                                            setPage(1);
                                        }}
                                        className={DATE_INPUT_CLASS}
                                    />
                                </label>

                                {hasFilters && (
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="flex h-11 items-center justify-center gap-2 rounded-xl border border-(--border) bg-(--bg-secondary) px-4 text-sm font-medium text-(--text-secondary) transition-colors hover:text-(--text-primary) active:scale-[0.98]"
                                    >
                                        <X className="h-4 w-4" />
                                        Сбросить
                                    </button>
                                )}
                            </div>
                        </div>
                    </section>

                    {activeFilter === "period" && (
                        <div
                            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 lg:hidden"
                            onClick={() => setActiveFilter(null)}
                        >
                            <div
                                className="flex max-h-[90dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-2xl border border-b-0 border-(--border) bg-(--bg-card) pb-[env(safe-area-inset-bottom)] shadow-2xl"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <div className="flex shrink-0 justify-center pb-2 pt-2.5">
                                    <div className="h-1 w-10 rounded-full bg-(--border)" />
                                </div>

                                <div className="flex shrink-0 items-center justify-between border-b border-(--border) px-4 pb-3">
                                    <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold text-(--text-primary)">
                                        <CalendarDays className="h-4 w-4 shrink-0 text-(--accent)" />
                                        Период событий
                                    </h2>

                                    <button
                                        type="button"
                                        onClick={() => setActiveFilter(null)}
                                        className="-mr-2 shrink-0 rounded-lg p-2 text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                        aria-label="Закрыть"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>

                                <div
                                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
                                    style={{ WebkitOverflowScrolling: "touch" }}
                                >
                                    <div className="flex flex-col gap-4">
                                        <label className="flex flex-col gap-2">
                                            <span className="text-sm font-medium text-(--text-secondary)">
                                                С даты и времени
                                            </span>

                                            <input
                                                type="datetime-local"
                                                value={dateFrom}
                                                max={dateTo || undefined}
                                                onChange={(event) => {
                                                    setDateFrom(
                                                        event.target.value,
                                                    );
                                                    setPage(1);
                                                }}
                                                className={DATE_INPUT_CLASS}
                                            />
                                        </label>

                                        <label className="flex flex-col gap-2">
                                            <span className="text-sm font-medium text-(--text-secondary)">
                                                По дату и время
                                            </span>

                                            <input
                                                type="datetime-local"
                                                value={dateTo}
                                                min={dateFrom || undefined}
                                                onChange={(event) => {
                                                    setDateTo(
                                                        event.target.value,
                                                    );
                                                    setPage(1);
                                                }}
                                                className={DATE_INPUT_CLASS}
                                            />
                                        </label>

                                        {(dateFrom || dateTo) && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setDateFrom("");
                                                    setDateTo("");
                                                    setPage(1);
                                                }}
                                                className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-(--border) bg-(--bg-secondary) px-4 text-sm font-medium text-(--text-secondary) transition-colors hover:text-(--text-primary)"
                                            >
                                                <X className="h-4 w-4" />
                                                Очистить период
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="shrink-0 border-t border-(--border) bg-(--bg-card) p-3">
                                    <button
                                        type="button"
                                        onClick={() => setActiveFilter(null)}
                                        className="w-full rounded-xl bg-(--accent) px-4 py-3 text-sm font-semibold text-(--bg-primary) transition-colors hover:bg-(--accent-hover) active:scale-[0.99]"
                                    >
                                        Готово
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div
                        id="activity-list"
                        className="overflow-hidden rounded-xl border border-(--border) bg-(--bg-card) shadow-sm"
                        aria-busy={isLoading}
                        aria-live="polite"
                    >
                        {isLoading ? (
                            <ul className="divide-y divide-(--border)">
                                {Array.from({ length: 5 }).map((_, index) => (
                                    <li
                                        key={index}
                                        className="animate-pulse p-4"
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className="h-9 w-9 shrink-0 rounded-lg bg-(--bg-secondary)" />

                                            <div className="min-w-0 flex-1 space-y-2">
                                                <div className="h-4 w-1/3 rounded bg-(--bg-secondary)" />
                                                <div className="h-3 w-1/2 rounded bg-(--bg-secondary)" />
                                            </div>

                                            <div className="h-3 w-16 shrink-0 rounded bg-(--bg-secondary)" />
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        ) : error ? (
                            <div className="p-8 text-center sm:p-12">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-(--bg-secondary)">
                                    <X className="h-8 w-8 text-red-500" />
                                </div>

                                <h3 className="mb-1 text-lg font-semibold text-(--text-primary)">
                                    Ошибка загрузки
                                </h3>

                                <p className="text-sm text-(--text-secondary)">
                                    {error}
                                </p>
                            </div>
                        ) : items.length === 0 ? (
                            <div className="p-8 text-center sm:p-12">
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-(--bg-secondary)">
                                    <Activity className="h-8 w-8 text-(--text-muted)" />
                                </div>

                                <h3 className="mb-1 text-lg font-semibold text-(--text-primary)">
                                    {hasFilters
                                        ? "Ничего не найдено"
                                        : "Пока нет событий"}
                                </h3>

                                <p className="mb-4 text-sm text-(--text-secondary)">
                                    {hasFilters
                                        ? "Попробуйте изменить фильтры"
                                        : "Здесь будет отображаться история активности"}
                                </p>

                                {hasFilters && (
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="inline-flex items-center gap-2 rounded-lg bg-(--accent) px-4 py-2 text-sm font-medium text-(--bg-primary) transition-colors hover:bg-(--accent-hover)"
                                    >
                                        <X className="h-4 w-4" />
                                        Сбросить фильтры
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div>
                                {grouped.map((group) => (
                                    <section key={group.key}>
                                        <h2 className="sticky top-0 z-10 border-b border-(--border) bg-(--bg-secondary) px-4 py-2 text-[10px] font-medium uppercase tracking-wider text-(--text-muted) sm:text-xs">
                                            {group.label}
                                        </h2>

                                        <ul className="divide-y divide-(--border)">
                                            {group.items.map((item) => (
                                                <ActivityRow
                                                    key={item.uuid}
                                                    item={item}
                                                />
                                            ))}
                                        </ul>
                                    </section>
                                ))}
                            </div>
                        )}
                    </div>

                    {total > 0 && (
                        <div className="mt-6 border-t border-(--border) pt-5 sm:pt-6">
                            <UnifiedPagination
                                currentPage={page}
                                totalPages={totalPages}
                                disabled={isLoading}
                                onPageChange={handlePageChange}
                            />
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

/* ---------- Строка события ---------- */

function ActivityRow({ item }: { item: ActivityItem }) {
    const actor =
        item.actor?.full_name ||
        item.actor?.username ||
        "Неизвестный пользователь";

    const actionVerb = ACTION_VERBS[item.action] ?? item.action;
    const actionLabel = ACTION_LABELS[item.action] ?? item.action;

    const targetLabel = TARGET_LABELS[item.target_type] ?? item.target_type;

    const targetAccusative =
        TARGET_ACCUSATIVE[item.target_type] ?? item.target_type;

    const styles = ACTION_STYLES[item.action] ?? DEFAULT_ACTION_STYLE;

    const Icon = ACTION_ICONS[item.action] ?? Activity;

    const changes = getActivityChanges(item.meta);
    const snapshot = getActivitySnapshot(item.meta);
    const legacyFields = getLegacyChangedFields(item.meta);

    const meta = isRecord(item.meta) ? item.meta : null;

    const routeFn = TARGET_ROUTES[item.target_type];

    const targetHref =
        item.target_id != null && routeFn ? routeFn(item.target_id) : null;

    const username = typeof meta?.username === "string" ? meta.username : null;

    const fullName =
        typeof meta?.full_name === "string" ? meta.full_name : null;

    return (
        <li className="p-3 transition-colors hover:bg-(--bg-secondary)/50 sm:p-4">
            <div className="flex items-start gap-3">
                <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}
                >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className="font-medium text-(--text-primary)">
                            {actor}
                        </span>

                        <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium sm:text-xs ${styles.badge}`}
                        >
                            {actionLabel}
                        </span>

                        {targetHref ? (
                            <Link
                                href={targetHref}
                                className="font-medium text-(--accent) underline-offset-2 hover:underline"
                            >
                                {targetLabel}
                                {item.target_id != null &&
                                    ` #${item.target_id}`}
                            </Link>
                        ) : (
                            <span className="font-medium text-(--text-primary)">
                                {targetLabel}
                                {item.target_id != null &&
                                    ` #${item.target_id}`}
                            </span>
                        )}
                    </div>

                    <p className="mt-0.5 text-xs text-(--text-secondary)">
                        {actor} {actionVerb} {targetAccusative}
                    </p>

                    {(username || fullName) && (
                        <div className="mt-2 flex flex-wrap gap-2">
                            {fullName && (
                                <span className="rounded-lg border border-(--border) bg-(--bg-secondary) px-2 py-1 text-[11px] text-(--text-secondary)">
                                    {fullName}
                                </span>
                            )}

                            {username && (
                                <span className="rounded-lg border border-(--border) bg-(--bg-secondary) px-2 py-1 text-[11px] text-(--text-secondary)">
                                    @{username}
                                </span>
                            )}
                        </div>
                    )}

                    {changes.length > 0 && (
                        <div className="mt-3 space-y-2">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-(--text-muted)">
                                Изменённые данные
                            </p>

                            <div className="space-y-2">
                                {changes.map((change, index) => (
                                    <div
                                        key={`${change.field}-${index}`}
                                        className="rounded-xl border border-(--border) bg-(--bg-secondary)/60 p-3"
                                    >
                                        <p className="mb-2 text-xs font-semibold text-(--text-primary)">
                                            {change.label ||
                                                FIELD_LABELS[change.field] ||
                                                change.field}
                                        </p>

                                        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                                            <div className="min-w-0">
                                                <span className="mb-1 block text-[10px] text-(--text-muted)">
                                                    Было
                                                </span>

                                                <p className="break-words text-xs text-(--text-secondary)">
                                                    {formatActivityValue(
                                                        change.oldValue,
                                                    )}
                                                </p>
                                            </div>

                                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-(--accent-dim)">
                                                <ArrowRight className="h-3.5 w-3.5 text-(--accent)" />
                                            </div>

                                            <div className="min-w-0">
                                                <span className="mb-1 block text-[10px] text-(--text-muted)">
                                                    Стало
                                                </span>

                                                <p className="break-words text-xs font-medium text-(--text-primary)">
                                                    {formatActivityValue(
                                                        change.newValue,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {item.action === "update" &&
                        changes.length === 0 &&
                        legacyFields.length > 0 && (
                            <div className="mt-3 rounded-xl border border-(--border) bg-(--bg-secondary)/60 p-3">
                                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-(--text-muted)">
                                    Изменённые поля
                                </p>

                                <div className="flex flex-wrap gap-1.5">
                                    {legacyFields.map((field) => (
                                        <span
                                            key={field}
                                            className="rounded-lg border border-(--border) bg-(--bg-card) px-2 py-1 text-xs text-(--text-secondary)"
                                        >
                                            {FIELD_LABELS[field] ?? field}
                                        </span>
                                    ))}
                                </div>

                                <p className="mt-2 text-[11px] text-(--text-muted)">
                                    Старые и новые значения для этой записи не
                                    сохранены.
                                </p>
                            </div>
                        )}

                    {(item.action === "create" || item.action === "delete") &&
                        snapshot.length > 0 && (
                            <div className="mt-3 rounded-xl border border-(--border) bg-(--bg-secondary)/60 p-3">
                                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-(--text-muted)">
                                    {item.action === "create"
                                        ? "Созданные данные"
                                        : "Данные удалённого объекта"}
                                </p>

                                <div className="space-y-2">
                                    {snapshot.map((entry) => (
                                        <div
                                            key={entry.label}
                                            className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                                        >
                                            <span className="shrink-0 text-xs text-(--text-muted)">
                                                {entry.label}
                                            </span>

                                            <span className="break-words text-xs font-medium text-(--text-primary) sm:text-right">
                                                {entry.value}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                </div>

                <time
                    dateTime={item.created_at}
                    title={formatFullDateTime(item.created_at)}
                    className="shrink-0 whitespace-nowrap text-[10px] text-(--text-muted) sm:text-xs"
                >
                    {formatRelativeTime(item.created_at)}
                </time>
            </div>
        </li>
    );
}

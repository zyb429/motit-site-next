"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    ArrowRight,
    ShieldCheck,
    Search,
    X,
    CheckCircle2,
    AlertTriangle,
    Ban,
    LogIn,
    LogOut,
    KeyRound,
    UserCog,
    ShieldAlert,
    ChevronDown,
    CalendarDays,
    Check,
} from "lucide-react";
import { UnifiedPagination } from "@/components/ui/UnifiedPagination";
import {
    formatFullDateTime,
    formatRelativeTime,
    dayKey,
    formatDayGroupLabel,
} from "@/lib/format-time";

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

type SecurityLogItem = {
    uuid: string;
    event: string;
    status: string;
    severity: string;
    ip_address: string | null;
    user_agent: string | null;
    request_id: string | null;
    meta: unknown;
    created_at: string;
    actor: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    } | null;
    subject: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    } | null;
};

type FilterKey = "category" | "event" | "status" | "severity" | "period";

type FilterOption = {
    value: string;
    label: string;
    description?: string;
};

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

        if (!isMobile) {
            updatePosition();
        }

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
                    if (open) {
                        close();
                    } else {
                        setOpen(true);
                    }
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
                  absolute inset-0
                  bg-black/50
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
                  bg-(--bg-card)
                  shadow-2xl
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
                      transition-colors
                      hover:bg-(--bg-secondary)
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
                        h-11 w-full rounded-xl
                        border border-(--border)
                        bg-(--bg-secondary)
                        pl-10 pr-3 text-sm
                        text-(--text-primary)
                        outline-none transition-colors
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
                      h-11 w-full rounded-xl
                      bg-(--accent) px-4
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
                z-[9999] overflow-hidden
                rounded-xl border border-(--border)
                bg-(--bg-card)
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
                      h-9 w-full rounded-lg
                      bg-(--bg-secondary)
                      pl-8 pr-2 text-xs
                      text-(--text-primary)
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
                          rounded-lg px-3 py-2.5 text-left
                          transition-colors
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

const PAGE_SIZE = 20;
const MAX_SEARCH_LENGTH = 200;

const CATEGORY_LABELS: Record<string, string> = {
    authentication: "Авторизация",
    passwords: "Пароли",
    accounts: "Учётные записи",
    access: "Доступ и права",
    sessions: "Сессии",
};

const CATEGORY_EVENTS: Record<string, string[]> = {
    authentication: ["login_success", "login_failed", "logout"],
    passwords: [
        "password_changed",
        "password_changed_by_admin",
        "password_reset",
        "password_reset_requested",
        "password_reset_failed",
        "password_reset_completed",
    ],
    accounts: [
        "user_created",
        "user_deleted",
        "user_blocked",
        "user_unblocked",
        "account_blocked",
        "account_unblocked",
    ],
    access: [
        "role_changed",
        "access_denied",
        "role_change_denied",
        "user_block_denied",
        "user_delete_denied",
    ],
    sessions: ["session_revoked"],
};

const EVENT_LABELS: Record<string, string> = {
    login_success: "Успешный вход",
    login_failed: "Неудачная попытка входа",
    logout: "Выход из системы",
    account_blocked: "Блокировка аккаунта",
    account_unblocked: "Разблокировка аккаунта",
    user_created: "Создание учётной записи",
    user_deleted: "Удаление учётной записи",
    user_blocked: "Блокировка пользователя",
    user_unblocked: "Разблокировка пользователя",
    role_changed: "Изменение роли",
    role_change_denied: "Отказ в изменении роли",
    access_denied: "Отказ в доступе",
    user_block_denied: "Отказ в блокировке пользователя",
    user_delete_denied: "Отказ в удалении пользователя",
    password_changed: "Изменение пароля",
    password_changed_by_admin: "Изменение пароля администратором",
    password_reset: "Сброс пароля",
    password_reset_requested: "Запрос сброса пароля",
    password_reset_failed: "Ошибка запроса сброса пароля",
    password_reset_completed: "Пароль успешно сброшен",
    session_revoked: "Завершение сессии",
};

const STATUS_LABELS: Record<string, string> = {
    success: "Успешно",
    failure: "Ошибка",
    denied: "Отказано",
    blocked: "Заблокировано",
};

const SEVERITY_LABELS: Record<string, string> = {
    info: "Информация",
    warning: "Предупреждение",
    critical: "Критическое",
};

const STATUS_STYLES: Record<string, string> = {
    success: "bg-green-500/10 text-green-500",
    failure: "bg-red-500/10 text-red-500",
    denied: "bg-orange-500/10 text-orange-500",
    blocked: "bg-red-500/10 text-red-500",
};

const SEVERITY_STYLES: Record<string, string> = {
    info: "bg-(--bg-secondary) text-(--text-secondary)",
    warning: "bg-yellow-500/10 text-yellow-500",
    critical: "bg-red-500/10 text-red-500",
};

const EVENT_ICONS: Record<string, typeof ShieldCheck> = {
    login_success: LogIn,
    login_failed: ShieldAlert,
    logout: LogOut,
    account_blocked: Ban,
    account_unblocked: CheckCircle2,
    user_created: CheckCircle2,
    user_deleted: Ban,
    user_blocked: Ban,
    user_unblocked: CheckCircle2,
    role_changed: UserCog,
    role_change_denied: AlertTriangle,
    access_denied: AlertTriangle,
    user_block_denied: AlertTriangle,
    user_delete_denied: AlertTriangle,
    password_changed: KeyRound,
    password_changed_by_admin: KeyRound,
    password_reset: KeyRound,
    password_reset_requested: KeyRound,
    password_reset_failed: AlertTriangle,
    password_reset_completed: CheckCircle2,
    session_revoked: ShieldAlert,
};

const DATE_INPUT_CLASS =
    "h-11 w-full min-w-0 rounded-xl border border-(--border) bg-(--bg-secondary) px-3 text-sm text-(--text-primary) outline-none transition-colors focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15";

/* ---------- Читаемые лейблы для meta ---------- */

const META_FIELD_LABELS: Record<string, string> = {
    username: "Пользователь",
    full_name: "ФИО",
    email: "Email",
    phone: "Телефон",
    role: "Роль",
    oldRole: "Было (роль)",
    newRole: "Стало (роль)",
    blocked: "Заблокирован",
    reason: "Причина",
    userId: "ID пользователя",
    subjectUuid: "UUID пользователя",
    count: "Количество",
    section: "Раздел",
};

/* ---------- Утилиты для meta ---------- */

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatMetaValue(value: unknown): string {
    if (value === null || value === undefined || value === "") {
        return "Не указано";
    }

    if (typeof value === "boolean") {
        return value ? "Да" : "Нет";
    }

    if (Array.isArray(value)) {
        return value.map(formatMetaValue).join(", ");
    }

    if (typeof value === "object") {
        try {
            return JSON.stringify(value);
        } catch {
            return String(value);
        }
    }

    return String(value);
}

/**
 * Собирает пары для отображения:
 * - diff-поля (oldValue/newValue, oldRole/newRole) → отдельные блоки «Было → Стало»
 * - остальные поля → пары «Лейбл: значение»
 */
function getMetaPresentation(meta: unknown): {
    diffs: Array<{ label: string; oldValue: unknown; newValue: unknown }>;
    pairs: Array<{ label: string; value: string }>;
} {
    const result = {
        diffs: [] as Array<{
            label: string;
            oldValue: unknown;
            newValue: unknown;
        }>,
        pairs: [] as Array<{ label: string; value: string }>,
    };

    if (!isRecord(meta)) return result;

    const consumed = new Set<string>();

    // role_changed: { username, oldRole, newRole }
    if ("oldRole" in meta || "newRole" in meta) {
        result.diffs.push({
            label: "Роль",
            oldValue: meta.oldRole,
            newValue: meta.newRole,
        });
        consumed.add("oldRole");
        consumed.add("newRole");
    }

    // user_blocked / user_unblocked: { username, blocked }
    if ("blocked" in meta && typeof meta.blocked === "boolean") {
        // Для событий блокировки показываем как diff: было false → стало true (или наоборот)
        result.diffs.push({
            label: "Блокировка",
            oldValue: !meta.blocked,
            newValue: meta.blocked,
        });
        consumed.add("blocked");
    }

    // Остальные поля — как пары
    for (const [key, value] of Object.entries(meta)) {
        if (consumed.has(key)) continue;
        if (value === null || value === undefined || value === "") continue;

        result.pairs.push({
            label: META_FIELD_LABELS[key] ?? key,
            value: formatMetaValue(value),
        });
    }

    return result;
}

function displayUser(user: SecurityLogItem["actor"]): string {
    if (!user) return "Неизвестный пользователь";

    return user.full_name || user.username || "Пользователь";
}

/* ---------- Компонент блока meta ---------- */

function SecurityLogMetaBlock({ meta }: { meta: unknown }) {
    const { diffs, pairs } = getMetaPresentation(meta);

    if (diffs.length === 0 && pairs.length === 0) return null;

    return (
        <div className="mt-3 space-y-2">
            {diffs.length > 0 && (
                <div className="space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-(--text-muted)">
                        Изменённые данные
                    </p>

                    {diffs.map((diff, index) => (
                        <div
                            key={`${diff.label}-${index}`}
                            className="rounded-xl border border-(--border) bg-(--bg-secondary)/60 p-3"
                        >
                            <p className="mb-2 text-xs font-semibold text-(--text-primary)">
                                {diff.label}
                            </p>

                            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                                <div className="min-w-0">
                                    <span className="mb-1 block text-[10px] text-(--text-muted)">
                                        Было
                                    </span>

                                    <p className="break-words text-xs text-(--text-secondary)">
                                        {formatMetaValue(diff.oldValue)}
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
                                        {formatMetaValue(diff.newValue)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {pairs.length > 0 && (
                <div className="rounded-xl border border-(--border) bg-(--bg-secondary)/60 p-3">
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-(--text-muted)">
                        Детали события
                    </p>

                    <div className="space-y-1.5">
                        {pairs.map((pair) => (
                            <div
                                key={pair.label}
                                className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                            >
                                <span className="shrink-0 text-xs text-(--text-muted)">
                                    {pair.label}
                                </span>

                                <span className="break-words text-xs font-medium text-(--text-primary) sm:text-right">
                                    {pair.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

export function SecurityLogsClient() {
    const router = useRouter();

    const [items, setItems] = useState<SecurityLogItem[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [category, setCategory] = useState("");
    const [event, setEvent] = useState("");
    const [status, setStatus] = useState("");
    const [severity, setSeverity] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");

    const [activeFilter, setActiveFilter] = useState<"period" | null>(null);

    const hasFilters = Boolean(
        debouncedSearch ||
        category ||
        event ||
        status ||
        severity ||
        dateFrom ||
        dateTo,
    );

    // Дебаунс поиска: значение уходит в запрос через 300 мс после ввода.
    useEffect(() => {
        const timer = setTimeout(() => {
            const next = search.trim().slice(0, MAX_SEARCH_LENGTH);
            setDebouncedSearch((prev) => {
                if (prev === next) return prev;
                setPage(1);
                return next;
            });
        }, 300);

        return () => clearTimeout(timer);
    }, [search]);

    const availableEvents = useMemo(() => {
        if (!category) {
            return Object.entries(EVENT_LABELS);
        }

        const allowedEvents = CATEGORY_EVENTS[category] ?? [];

        return allowedEvents
            .filter((key) => EVENT_LABELS[key])
            .map((key) => [key, EVENT_LABELS[key]] as [string, string]);
    }, [category]);

    const filterOptions = useMemo<
        Record<Exclude<FilterKey, "period">, FilterOption[]>
    >(
        () => ({
            category: [
                { value: "", label: "Все категории" },
                ...Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
                    value,
                    label,
                })),
            ],
            event: [
                { value: "", label: "Все события" },
                ...availableEvents.map(([value, label]) => ({ value, label })),
            ],
            status: [
                { value: "", label: "Все результаты" },
                ...Object.entries(STATUS_LABELS).map(([value, label]) => ({
                    value,
                    label,
                })),
            ],
            severity: [
                { value: "", label: "Все уровни" },
                ...Object.entries(SEVERITY_LABELS).map(([value, label]) => ({
                    value,
                    label,
                })),
            ],
        }),
        [availableEvents],
    );

    const filterValues: Record<Exclude<FilterKey, "period">, string> = {
        category,
        event,
        status,
        severity,
    };

    const filterTitles: Record<FilterKey, string> = {
        category: "Категория",
        event: "Событие",
        status: "Результат",
        severity: "Уровень важности",
        period: "Период событий",
    };

    const applyFilter = (key: Exclude<FilterKey, "period">, value: string) => {
        if (key === "category") {
            setCategory(value);
            setEvent("");
        } else if (key === "event") {
            setEvent(value);
        } else if (key === "status") {
            setStatus(value);
        } else if (key === "severity") {
            setSeverity(value);
        }

        setPage(1);
        setActiveFilter(null);
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
    };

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
        const params = new URLSearchParams({
            page: String(page),
            pageSize: String(PAGE_SIZE),
        });

        if (debouncedSearch) params.set("search", debouncedSearch);
        if (category) params.set("category", category);
        if (event) params.set("event", event);
        if (status) params.set("status", status);
        if (severity) params.set("severity", severity);
        if (dateFrom) params.set("dateFrom", dateFrom);
        if (dateTo) params.set("dateTo", dateTo);

        window.history.replaceState(
            null,
            "",
            `${window.location.pathname}?${params.toString()}`,
        );
    }, [
        page,
        debouncedSearch,
        category,
        event,
        status,
        severity,
        dateFrom,
        dateTo,
    ]);

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            setIsLoading(true);
            setError(null);

            const params = new URLSearchParams({
                page: String(page),
                pageSize: String(PAGE_SIZE),
            });

            if (debouncedSearch) params.set("search", debouncedSearch);
            if (category) params.set("category", category);
            if (event) params.set("event", event);
            if (status) params.set("status", status);
            if (severity) params.set("severity", severity);
            if (dateFrom) params.set("dateFrom", dateFrom);
            if (dateTo) params.set("dateTo", dateTo);

            try {
                const response = await fetch(
                    `/api/admin/security-logs?${params.toString()}`,
                    { signal: controller.signal },
                );

                if (response.status === 401) {
                    router.push("/login?from=/admin/security-logs");
                    return;
                }

                if (response.status === 403) {
                    router.push("/admin");
                    return;
                }

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const result = await response.json();

                setItems(result.data ?? []);
                setTotal(result.meta?.total ?? 0);
                setTotalPages(result.meta?.totalPages ?? 1);
            } catch (err) {
                if (err instanceof DOMException && err.name === "AbortError") {
                    return;
                }

                console.error("Failed to load security logs:", err);
                setError("Не удалось загрузить журнал безопасности");
                setItems([]);
                setTotal(0);
                setTotalPages(1);
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }

        load();

        return () => controller.abort();
    }, [
        page,
        debouncedSearch,
        category,
        event,
        status,
        severity,
        dateFrom,
        dateTo,
        router,
    ]);

    const resetFilters = () => {
        setSearch("");
        setDebouncedSearch("");
        setCategory("");
        setEvent("");
        setStatus("");
        setSeverity("");
        setDateFrom("");
        setDateTo("");
        setPage(1);
        setActiveFilter(null);
    };

    const grouped = useMemo(() => {
        const groups: {
            key: string;
            label: string;
            items: SecurityLogItem[];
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

    const renderFilterSheet = () => {
        if (activeFilter !== "period") return null;

        return (
            <div
                className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 lg:hidden"
                onClick={() => setActiveFilter(null)}
            >
                <div
                    className="flex max-h-[90dvh] w-full min-h-0 flex-col overflow-hidden rounded-t-2xl border border-b-0 border-(--border) bg-(--bg-card) pb-[env(safe-area-inset-bottom)] shadow-2xl"
                    onClick={(event) => event.stopPropagation()}
                >
                    <div className="flex shrink-0 justify-center pb-2 pt-2.5">
                        <div className="h-1 w-10 rounded-full bg-(--border)" />
                    </div>

                    <div className="flex shrink-0 items-center justify-between border-b border-(--border) px-4 pb-3">
                        <h2 className="flex min-w-0 items-center gap-2 text-base font-semibold text-(--text-primary)">
                            <CalendarDays className="h-4 w-4 shrink-0 text-(--accent)" />
                            <span className="truncate">Период событий</span>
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
                                    onChange={(e) => {
                                        setDateFrom(e.target.value);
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
                                    onChange={(e) => {
                                        setDateTo(e.target.value);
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
        );
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg-primary)">
            <header className="z-20 shrink-0 border-b border-(--border) bg-(--bg-card)">
                <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center px-3 py-2 sm:min-h-20 sm:px-6 sm:py-0">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                        <Link
                            href="/admin"
                            className="shrink-0 rounded-lg p-2 text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                            aria-label="Назад"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Link>

                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/10 sm:h-11 sm:w-11">
                            <ShieldCheck className="h-5 w-5 text-red-500 sm:h-6 sm:w-6" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="truncate text-sm font-bold text-(--text-primary) sm:text-xl">
                                Журнал безопасности
                            </h1>
                            <p className="text-[10px] text-(--text-secondary) sm:text-sm">
                                Авторизация, доступ и события безопасности
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <main
                className="
          min-h-0 flex-1 overflow-x-hidden overflow-y-auto
          overscroll-y-contain touch-pan-y
          px-3 py-4 sm:px-6 sm:py-6 lg:py-8
        "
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

                        {/* Поиск по журналу — живой, без кнопки «Найти», как в постах */}
                        <div className="mb-4 relative min-w-0">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />

                            <input
                                type="search"
                                value={search}
                                maxLength={MAX_SEARCH_LENGTH}
                                onChange={(e) =>
                                    handleSearchChange(e.target.value)
                                }
                                placeholder="Поиск по событиям, пользователям, IP, устройствам..."
                                aria-label="Поиск по журналу безопасности"
                                className={`h-11 w-full min-w-0 rounded-xl border border-(--border) bg-(--bg-secondary) pl-10 text-sm text-(--text-primary) outline-none transition-colors placeholder:text-(--text-muted) focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15 ${
                                    search ? "pr-10" : "pr-4"
                                }`}
                            />

                            {search && (
                                <button
                                    type="button"
                                    onClick={() => handleSearchChange("")}
                                    className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--bg-card) hover:text-(--text-primary)"
                                    aria-label="Очистить поиск"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            )}
                        </div>

                        {/* Мобильные фильтры */}
                        <div className="grid grid-cols-2 gap-2 lg:hidden">
                            {(
                                [
                                    "category",
                                    "event",
                                    "status",
                                    "severity",
                                ] as const
                            ).map((key) => (
                                <label
                                    key={key}
                                    className="flex min-w-0 flex-col gap-1.5"
                                >
                                    <span className="px-1 text-[10px] font-medium text-(--text-muted)">
                                        {filterTitles[key]}
                                    </span>
                                    <CustomDropdown
                                        value={filterValues[key]}
                                        options={filterOptions[key]}
                                        ariaLabel={filterTitles[key]}
                                        onChange={(value) =>
                                            applyFilter(key, value)
                                        }
                                    />
                                </label>
                            ))}

                            <button
                                type="button"
                                onClick={() => setActiveFilter("period")}
                                className={`col-span-2 flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                                    dateFrom || dateTo
                                        ? "border-(--accent)/50 bg-(--accent-dim)"
                                        : "border-(--border) bg-(--bg-secondary) hover:border-(--accent)/40"
                                }`}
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
                        </div>

                        {/* Десктопные фильтры */}
                        <div className="hidden grid-cols-2 gap-3 lg:grid lg:grid-cols-4">
                            <label className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-xs font-medium text-(--text-secondary)">
                                    Категория
                                </span>
                                <CustomDropdown
                                    value={category}
                                    options={filterOptions.category}
                                    ariaLabel="Категория"
                                    onChange={(value) =>
                                        applyFilter("category", value)
                                    }
                                />
                            </label>

                            <label className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-xs font-medium text-(--text-secondary)">
                                    Событие
                                </span>
                                <CustomDropdown
                                    value={event}
                                    options={filterOptions.event}
                                    ariaLabel="Событие"
                                    onChange={(value) =>
                                        applyFilter("event", value)
                                    }
                                />
                            </label>

                            <label className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-xs font-medium text-(--text-secondary)">
                                    Результат
                                </span>
                                <CustomDropdown
                                    value={status}
                                    options={filterOptions.status}
                                    ariaLabel="Результат"
                                    onChange={(value) =>
                                        applyFilter("status", value)
                                    }
                                />
                            </label>

                            <label className="flex min-w-0 flex-col gap-1.5">
                                <span className="text-xs font-medium text-(--text-secondary)">
                                    Уровень важности
                                </span>
                                <CustomDropdown
                                    value={severity}
                                    options={filterOptions.severity}
                                    ariaLabel="Уровень важности"
                                    onChange={(value) =>
                                        applyFilter("severity", value)
                                    }
                                />
                            </label>
                        </div>

                        {/* Период для десктопа */}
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
                                        onChange={(e) => {
                                            setDateFrom(e.target.value);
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
                                        onChange={(e) => {
                                            setDateTo(e.target.value);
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

                    {/* Список событий */}
                    <section
                        className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) shadow-sm"
                        aria-busy={isLoading}
                    >
                        {isLoading ? (
                            <div className="p-8 text-center text-sm text-(--text-muted)">
                                Загрузка журнала безопасности…
                            </div>
                        ) : error ? (
                            <div className="p-8 text-center">
                                <ShieldAlert className="mx-auto mb-3 h-9 w-9 text-red-500" />
                                <p className="text-sm text-red-500">{error}</p>
                            </div>
                        ) : items.length === 0 ? (
                            <div className="px-4 py-10 text-center sm:px-8 sm:py-12">
                                <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-(--text-muted)" />

                                <h3 className="font-semibold text-(--text-primary)">
                                    {hasFilters
                                        ? "Ничего не найдено"
                                        : "Пока нет событий"}
                                </h3>

                                <p className="mt-1 text-sm text-(--text-secondary)">
                                    {hasFilters
                                        ? "Измените параметры фильтрации"
                                        : "Здесь будут отображаться события безопасности"}
                                </p>

                                {hasFilters && (
                                    <button
                                        type="button"
                                        onClick={resetFilters}
                                        className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-(--accent) px-4 py-2 text-sm font-medium text-(--bg-primary) transition-opacity hover:opacity-90"
                                    >
                                        Сбросить фильтры
                                    </button>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="flex items-center justify-between gap-2 border-b border-(--border) px-3 py-3 sm:px-4">
                                    <span className="text-xs text-(--text-muted)">
                                        Найдено событий
                                    </span>
                                    <span className="rounded-full bg-(--accent-dim) px-2.5 py-1 text-xs font-semibold text-(--accent)">
                                        {total}
                                    </span>
                                </div>

                                {grouped.map((group) => (
                                    <section key={group.key}>
                                        <h2 className="sticky top-0 z-10 border-b border-(--border) bg-(--bg-secondary) px-3 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-(--text-muted) sm:px-4 sm:text-xs">
                                            {group.label}
                                        </h2>

                                        <ul className="divide-y divide-(--border)">
                                            {group.items.map((item) => (
                                                <SecurityLogRow
                                                    key={item.uuid}
                                                    item={item}
                                                />
                                            ))}
                                        </ul>
                                    </section>
                                ))}
                            </>
                        )}
                    </section>

                    {/* Пагинация */}
                    {total > 0 && (
                        <div className="mt-6 border-t border-(--border) pt-5 sm:pt-6">
                            <div className="mb-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
                                <p className="text-center text-xs text-(--text-muted) sm:text-left sm:text-sm">
                                    Показаны{" "}
                                    <span className="font-semibold text-(--text-primary) tabular-nums">
                                        {(page - 1) * PAGE_SIZE + 1}–
                                        {Math.min(page * PAGE_SIZE, total)}
                                    </span>
                                    <span> из </span>
                                    <span className="font-semibold text-(--text-primary) tabular-nums">
                                        {total}
                                    </span>
                                    <span>
                                        {" "}
                                        {total === 1 ? "события" : "событий"}
                                    </span>
                                </p>

                                {totalPages > 1 && (
                                    <p className="text-xs text-(--text-muted) sm:text-sm">
                                        Страница{" "}
                                        <span className="font-semibold text-(--text-primary) tabular-nums">
                                            {page}
                                        </span>{" "}
                                        из{" "}
                                        <span className="font-semibold text-(--text-primary) tabular-nums">
                                            {totalPages}
                                        </span>
                                    </p>
                                )}
                            </div>

                            {totalPages > 1 && (
                                <div className="flex w-full justify-center">
                                    <UnifiedPagination
                                        currentPage={page}
                                        totalPages={totalPages}
                                        disabled={isLoading}
                                        onPageChange={setPage}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>

            {renderFilterSheet()}
        </div>
    );
}

function SecurityLogRow({ item }: { item: SecurityLogItem }) {
    const Icon = EVENT_ICONS[item.event] ?? ShieldAlert;

    const showActor = item.event !== "login_failed" && item.actor !== null;

    const actor = showActor ? displayUser(item.actor) : null;
    const subject = item.subject ? displayUser(item.subject) : null;

    return (
        <li className="p-3 transition-colors hover:bg-(--bg-secondary)/50 sm:p-4">
            <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500 sm:h-10 sm:w-10">
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="break-words text-sm font-semibold text-(--text-primary)">
                            {EVENT_LABELS[item.event] ?? item.event}
                        </span>

                        <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                STATUS_STYLES[item.status] ??
                                "bg-(--bg-secondary) text-(--text-secondary)"
                            }`}
                        >
                            {STATUS_LABELS[item.status] ?? item.status}
                        </span>

                        <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                SEVERITY_STYLES[item.severity] ??
                                "bg-(--bg-secondary) text-(--text-secondary)"
                            }`}
                        >
                            {SEVERITY_LABELS[item.severity] ?? item.severity}
                        </span>
                    </div>

                    {showActor && actor && (
                        <p className="mt-1 break-words text-xs text-(--text-secondary)">
                            Инициатор: {actor}
                        </p>
                    )}

                    {subject && subject !== actor && (
                        <p className="break-words text-xs text-(--text-secondary)">
                            Затронутый пользователь: {subject}
                        </p>
                    )}

                    {/* Структурированный блок meta */}
                    <SecurityLogMetaBlock meta={item.meta} />

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-(--text-muted)">
                        {item.ip_address && <span>IP: {item.ip_address}</span>}
                        {item.request_id && (
                            <span className="break-all">
                                ID: {item.request_id}
                            </span>
                        )}
                        {item.user_agent && (
                            <span className="break-all">
                                Устройство: {item.user_agent}
                            </span>
                        )}
                    </div>

                    <time
                        dateTime={item.created_at}
                        title={formatFullDateTime(item.created_at)}
                        className="mt-2 block text-[10px] text-(--text-muted) sm:hidden"
                    >
                        {formatFullDateTime(item.created_at)}
                        <span className="ml-1.5 opacity-70">
                            ({formatRelativeTime(item.created_at)})
                        </span>
                    </time>
                </div>

                <time
                    dateTime={item.created_at}
                    title={formatFullDateTime(item.created_at)}
                    className="hidden shrink-0 whitespace-nowrap text-right text-xs text-(--text-muted) sm:block"
                >
                    <span className="block">
                        {formatFullDateTime(item.created_at)}
                    </span>
                    <span className="mt-1 block text-[10px] opacity-70">
                        {formatRelativeTime(item.created_at)}
                    </span>
                </time>
            </div>
        </li>
    );
}

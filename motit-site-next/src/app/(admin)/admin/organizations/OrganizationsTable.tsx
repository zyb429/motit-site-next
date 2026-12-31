"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useTransition,
    useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
    Search,
    Building2,
    Users,
    FileText,
    Mail,
    Phone,
    MapPin,
    Pencil,
    Trash2,
    Loader2,
    ArrowUp,
    ArrowDown,
    ChevronDown,
    Check,
    X,
} from "lucide-react";
import { OrganizationModal } from "@/components/admin/OrganizationModal";
import { OrganizationMembersModal } from "@/components/admin/OrganizationMembersModal";

type Organization = {
    uuid: string;
    name: string;
    inn: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    is_active: boolean;
    clientsCount: number;
    ticketsCount: number;
};

type SortKey = "name" | "inn" | "clientsCount" | "ticketsCount";
type SortDir = "asc" | "desc";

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

function SortHeader({
    label,
    sortKeyName,
    currentSortKey,
    currentSortDir,
    onToggle,
}: {
    label: string;
    sortKeyName: SortKey;
    currentSortKey: SortKey;
    currentSortDir: SortDir;
    onToggle: (key: SortKey) => void;
}) {
    const isActive = currentSortKey === sortKeyName;

    return (
        <th className="px-4 py-3 text-left">
            <button
                type="button"
                onClick={() => onToggle(sortKeyName)}
                className="
          inline-flex select-none items-center gap-1.5
          whitespace-nowrap text-xs font-semibold
          uppercase tracking-wider
          text-(--text-muted)
          transition-colors hover:text-(--text-primary)
        "
            >
                {label}

                {isActive ? (
                    currentSortDir === "asc" ? (
                        <ArrowUp className="h-3.5 w-3.5 text-(--accent)" />
                    ) : (
                        <ArrowDown className="h-3.5 w-3.5 text-(--accent)" />
                    )
                ) : (
                    <span className="flex h-3.5 w-3.5 items-center justify-center opacity-0">
                        <ArrowUp className="h-3 w-3" />
                    </span>
                )}
            </button>
        </th>
    );
}

/* =========================================================
   CUSTOM DROPDOWN
========================================================= */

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

/* =========================================================
   ORGANIZATIONS TABLE
========================================================= */

export function OrganizationsTable({
    organizations,
}: {
    organizations: Organization[];
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [sortKey, setSortKey] = useState<SortKey>("name");
    const [sortDir, setSortDir] = useState<SortDir>("asc");

    const [busyUuid, setBusyUuid] = useState<string | null>(null);
    const [editing, setEditing] = useState<Organization | null>(null);
    const [viewingMembers, setViewingMembers] = useState<Organization | null>(
        null,
    );
    const [error, setError] = useState<string | null>(null);

    const statusOptions: DropdownOption[] = [
        { value: "all", label: "Все организации" },
        { value: "active", label: "Активные" },
        { value: "inactive", label: "Неактивные" },
    ];

    /* FILTERED ORGANIZATIONS */

    const filtered = useMemo(() => {
        const q = query.toLocaleLowerCase().trim();

        const result = organizations.filter((organization) => {
            const matchQuery =
                !q ||
                organization.name.toLocaleLowerCase().includes(q) ||
                organization.inn?.toLocaleLowerCase().includes(q) ||
                organization.email?.toLocaleLowerCase().includes(q) ||
                organization.phone?.toLocaleLowerCase().includes(q) ||
                organization.address?.toLocaleLowerCase().includes(q);

            const matchStatus =
                statusFilter === "all" ||
                (statusFilter === "active" && organization.is_active) ||
                (statusFilter === "inactive" && !organization.is_active);

            return matchQuery && matchStatus;
        });

        result.sort((a, b) => {
            let comparison = 0;

            switch (sortKey) {
                case "name":
                    comparison = a.name.localeCompare(b.name, "ru");
                    break;

                case "inn":
                    comparison = (a.inn ?? "").localeCompare(b.inn ?? "", "ru");
                    break;

                case "clientsCount":
                    comparison = a.clientsCount - b.clientsCount;
                    break;

                case "ticketsCount":
                    comparison = a.ticketsCount - b.ticketsCount;
                    break;
            }

            return sortDir === "asc" ? comparison : -comparison;
        });

        return result;
    }, [organizations, query, statusFilter, sortKey, sortDir]);

    /* SORT */

    const toggleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortDir((direction) => (direction === "asc" ? "desc" : "asc"));
        } else {
            setSortKey(key);
            setSortDir("asc");
        }
    };

    /* DELETE ORGANIZATION */

    const deleteOrg = async (uuid: string, name: string) => {
        if (!confirm(`Удалить организацию «${name}»? Действие необратимо.`)) {
            return;
        }

        setError(null);
        setBusyUuid(uuid);

        try {
            const response = await fetch(`/api/admin/organizations/${uuid}`, {
                method: "DELETE",
            });

            if (!response.ok) {
                const responseError = await response.json().catch(() => ({}));
                throw new Error(responseError.error || "Ошибка удаления");
            }

            startTransition(() => router.refresh());
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ошибка");
        } finally {
            setBusyUuid(null);
        }
    };

    /* LABELS */

    const getClientsLabel = (count: number) => {
        const lastTwo = count % 100;
        const last = count % 10;

        if (lastTwo >= 11 && lastTwo <= 14) return "клиентов";
        if (last === 1) return "клиент";
        if (last >= 2 && last <= 4) return "клиента";

        return "клиентов";
    };

    /* ACTIONS */

    const renderActions = (organization: Organization) => {
        const isBusy = busyUuid === organization.uuid;

        return (
            <div className="flex shrink-0 items-center gap-1">
                {isBusy && (
                    <Loader2 className="h-4 w-4 animate-spin text-(--accent)" />
                )}

                <button
                    type="button"
                    onClick={() => setViewingMembers(organization)}
                    disabled={isBusy}
                    title="Посмотреть состав организации"
                    aria-label={`Состав организации ${organization.name}`}
                    className="
            inline-flex h-9 items-center justify-center gap-1.5
            rounded-lg px-2.5
            text-xs font-medium text-(--text-secondary)
            transition-colors
            hover:bg-(--accent-dim)
            hover:text-(--accent)
            disabled:opacity-50
          "
                >
                    <Users className="h-4 w-4" />
                    <span>Состав</span>
                </button>

                <button
                    type="button"
                    onClick={() => setEditing(organization)}
                    disabled={isBusy}
                    title="Редактировать"
                    aria-label={`Редактировать ${organization.name}`}
                    className="
            flex h-9 w-9 items-center justify-center
            rounded-lg text-(--text-muted)
            transition-colors
            hover:bg-(--accent-dim)
            hover:text-(--accent)
            disabled:opacity-50
          "
                >
                    <Pencil className="h-4 w-4" />
                </button>

                <button
                    type="button"
                    onClick={() =>
                        deleteOrg(organization.uuid, organization.name)
                    }
                    disabled={isBusy}
                    title="Удалить"
                    aria-label={`Удалить ${organization.name}`}
                    className="
            flex h-9 w-9 items-center justify-center
            rounded-lg text-(--text-muted)
            transition-colors
            hover:bg-red-500/10
            hover:text-red-400
            disabled:opacity-50
          "
                >
                    <Trash2 className="h-4 w-4" />
                </button>
            </div>
        );
    };

    const hasFilters = Boolean(query.trim() || statusFilter !== "all");

    /* RENDER */

    return (
        <div className="min-w-0 space-y-4">
            {/* FILTERS */}

            <section
                className="
          rounded-2xl border border-(--border)
          bg-(--bg-card) p-3 shadow-sm
          sm:p-4
        "
            >
                <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_200px]">
                    <label className="relative block min-w-0">
                        <span className="sr-only">Поиск организаций</span>

                        <Search
                            className="
                pointer-events-none absolute
                left-3 top-1/2 h-4 w-4
                -translate-y-1/2 text-(--text-muted)
              "
                        />

                        <input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            disabled={isPending}
                            placeholder="Поиск по названию, ИНН, email, телефону или адресу..."
                            className={`
                h-11 w-full min-w-0
                rounded-xl border border-(--border)
                bg-(--bg-secondary)
                pl-10 text-sm
                text-(--text-primary)
                outline-none transition-colors
                placeholder:text-(--text-muted)
                focus:border-(--accent)
                focus:ring-2 focus:ring-(--accent)/15
                disabled:cursor-not-allowed disabled:opacity-60
                ${query ? "pr-10" : "pr-3"}
              `}
                        />

                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                disabled={isPending}
                                aria-label="Очистить поиск"
                                title="Очистить поиск"
                                className="
                  absolute right-2 top-1/2
                  flex h-7 w-7 -translate-y-1/2
                  items-center justify-center
                  rounded-lg text-(--text-muted)
                  transition-colors
                  hover:bg-(--bg-card)
                  hover:text-(--text-primary)
                  disabled:cursor-not-allowed disabled:opacity-50
                "
                            >
                                <X className="h-4 w-4" />
                            </button>
                        )}
                    </label>

                    <CustomDropdown
                        value={statusFilter}
                        options={statusOptions}
                        onChange={setStatusFilter}
                        ariaLabel="Фильтр по статусу"
                    />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-(--text-muted)">
                        Найдено:{" "}
                        <span className="font-semibold text-(--text-primary)">
                            {filtered.length}
                        </span>
                    </p>

                    {isPending && (
                        <span className="inline-flex items-center gap-2 text-xs text-(--text-muted)">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Обновление...
                        </span>
                    )}
                </div>

                {error && (
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => setError(null)}
                            className="shrink-0 hover:underline"
                        >
                            Закрыть
                        </button>
                    </div>
                )}
            </section>

            {/* MOBILE CARDS */}

            <div className="grid min-w-0 grid-cols-1 gap-3 md:hidden">
                {filtered.length === 0 ? (
                    <EmptyOrganizations hasFilters={hasFilters} />
                ) : (
                    filtered.map((organization) => (
                        <article
                            key={organization.uuid}
                            className="
                min-w-0 overflow-hidden
                rounded-2xl border border-(--border)
                bg-(--bg-card) p-3 shadow-sm
              "
                        >
                            <div className="flex min-w-0 items-start gap-3">
                                <div
                                    className="
                    flex h-11 w-11 shrink-0
                    items-center justify-center
                    rounded-xl bg-(--accent-dim)
                  "
                                >
                                    <Building2 className="h-5 w-5 text-(--accent)" />
                                </div>

                                <div className="min-w-0 flex-1">
                                    <h3 className="break-words text-sm font-semibold text-(--text-primary)">
                                        {organization.name}
                                    </h3>

                                    <p className="mt-0.5 text-xs text-(--text-muted)">
                                        ИНН: {organization.inn || "—"}
                                    </p>
                                </div>

                                {organization.is_active ? (
                                    <span className="shrink-0 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[10px] font-medium text-emerald-400">
                                        Активна
                                    </span>
                                ) : (
                                    <span className="shrink-0 rounded-md border border-red-500/20 bg-red-500/10 px-2 py-1 text-[10px] font-medium text-red-400">
                                        Неактивна
                                    </span>
                                )}
                            </div>

                            <div className="mt-3 space-y-2 border-t border-(--border) pt-3">
                                {organization.email && (
                                    <div className="flex min-w-0 items-center gap-2">
                                        <Mail className="h-3.5 w-3.5 shrink-0 text-(--text-muted)" />
                                        <span className="break-all text-xs text-(--text-secondary)">
                                            {organization.email}
                                        </span>
                                    </div>
                                )}

                                {organization.phone && (
                                    <div className="flex min-w-0 items-center gap-2">
                                        <Phone className="h-3.5 w-3.5 shrink-0 text-(--text-muted)" />
                                        <span className="break-words text-xs text-(--text-secondary)">
                                            {organization.phone}
                                        </span>
                                    </div>
                                )}

                                {organization.address && (
                                    <div className="flex min-w-0 items-start gap-2">
                                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--text-muted)" />
                                        <span className="break-words text-xs text-(--text-secondary)">
                                            {organization.address}
                                        </span>
                                    </div>
                                )}

                                {!organization.email &&
                                    !organization.phone &&
                                    !organization.address && (
                                        <p className="text-xs text-(--text-muted)">
                                            Контактная информация не указана
                                        </p>
                                    )}
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-3">
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="inline-flex items-center gap-1.5 text-xs text-(--text-secondary)">
                                        <Users className="h-3.5 w-3.5 text-(--text-muted)" />
                                        {organization.clientsCount}{" "}
                                        {getClientsLabel(
                                            organization.clientsCount,
                                        )}
                                    </span>

                                    <span className="inline-flex items-center gap-1.5 text-xs text-(--text-secondary)">
                                        <FileText className="h-3.5 w-3.5 text-(--text-muted)" />
                                        {organization.ticketsCount} заявок
                                    </span>
                                </div>

                                {renderActions(organization)}
                            </div>
                        </article>
                    ))
                )}
            </div>

            {/* DESKTOP TABLE */}

            <div
                className="
          hidden overflow-hidden
          rounded-2xl border border-(--border)
          bg-(--bg-card) shadow-sm
          md:block
        "
            >
                {filtered.length === 0 ? (
                    <EmptyOrganizations hasFilters={hasFilters} />
                ) : (
                    <div className="w-full overflow-x-auto overscroll-x-contain">
                        <table className="w-full min-w-[950px]">
                            <thead className="border-b border-(--border) bg-(--bg-secondary)">
                                <tr>
                                    <SortHeader
                                        label="Организация"
                                        sortKeyName="name"
                                        currentSortKey={sortKey}
                                        currentSortDir={sortDir}
                                        onToggle={toggleSort}
                                    />

                                    <SortHeader
                                        label="ИНН"
                                        sortKeyName="inn"
                                        currentSortKey={sortKey}
                                        currentSortDir={sortDir}
                                        onToggle={toggleSort}
                                    />

                                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
                                        Контакты
                                    </th>

                                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
                                        Статус
                                    </th>

                                    <SortHeader
                                        label="Клиенты"
                                        sortKeyName="clientsCount"
                                        currentSortKey={sortKey}
                                        currentSortDir={sortDir}
                                        onToggle={toggleSort}
                                    />

                                    <SortHeader
                                        label="Заявки"
                                        sortKeyName="ticketsCount"
                                        currentSortKey={sortKey}
                                        currentSortDir={sortDir}
                                        onToggle={toggleSort}
                                    />

                                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
                                        Действия
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-(--border)">
                                {filtered.map((organization) => (
                                    <tr
                                        key={organization.uuid}
                                        className="transition-colors hover:bg-(--bg-secondary)/50"
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex min-w-0 items-center gap-3">
                                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                                                    <Building2 className="h-4 w-4 text-(--accent)" />
                                                </div>

                                                <span
                                                    className="max-w-56 truncate text-sm font-medium text-(--text-primary)"
                                                    title={organization.name}
                                                >
                                                    {organization.name}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="whitespace-nowrap px-4 py-3">
                                            <span className="text-sm text-(--text-secondary)">
                                                {organization.inn || "—"}
                                            </span>
                                        </td>

                                        <td className="max-w-64 px-4 py-3">
                                            <div className="space-y-1">
                                                {organization.email && (
                                                    <div className="flex items-center gap-1.5">
                                                        <Mail className="h-3 w-3 shrink-0 text-(--text-muted)" />
                                                        <span className="truncate text-xs text-(--text-secondary)">
                                                            {organization.email}
                                                        </span>
                                                    </div>
                                                )}

                                                {organization.phone && (
                                                    <div className="flex items-center gap-1.5">
                                                        <Phone className="h-3 w-3 shrink-0 text-(--text-muted)" />
                                                        <span className="truncate text-xs text-(--text-secondary)">
                                                            {organization.phone}
                                                        </span>
                                                    </div>
                                                )}

                                                {!organization.email &&
                                                    !organization.phone && (
                                                        <span className="text-xs text-(--text-muted)">
                                                            —
                                                        </span>
                                                    )}
                                            </div>
                                        </td>

                                        <td className="px-4 py-3">
                                            {organization.is_active ? (
                                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                                    Активна
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-400">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                                                    Неактивна
                                                </span>
                                            )}
                                        </td>

                                        <td className="whitespace-nowrap px-4 py-3">
                                            <span className="inline-flex items-center gap-2 text-sm text-(--text-secondary)">
                                                <Users className="h-4 w-4 text-(--text-muted)" />
                                                {organization.clientsCount}
                                            </span>
                                        </td>

                                        <td className="whitespace-nowrap px-4 py-3">
                                            <span className="inline-flex items-center gap-2 text-sm text-(--text-secondary)">
                                                <FileText className="h-4 w-4 text-(--text-muted)" />
                                                {organization.ticketsCount}
                                            </span>
                                        </td>

                                        <td className="px-4 py-3">
                                            <div className="flex justify-end">
                                                {renderActions(organization)}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* RESULTS COUNT */}

            {filtered.length > 0 && (
                <p className="pb-1 text-center text-xs text-(--text-muted)">
                    Показано {filtered.length} из {organizations.length}
                </p>
            )}

            {/* EDIT MODAL */}

            {editing && (
                <OrganizationModal
                    organization={editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => {
                        setEditing(null);
                        startTransition(() => router.refresh());
                    }}
                />
            )}

            {/* ORGANIZATION MEMBERS */}

            {viewingMembers && (
                <OrganizationMembersModal
                    organization={viewingMembers}
                    onClose={() => setViewingMembers(null)}
                    onChanged={() => {
                        startTransition(() => router.refresh());
                    }}
                />
            )}
        </div>
    );
}

/* =========================================================
   EMPTY ORGANIZATIONS
========================================================= */

function EmptyOrganizations({ hasFilters }: { hasFilters: boolean }) {
    return (
        <div className="px-4 py-10 text-center sm:px-8 sm:py-12">
            <div
                className="
          mx-auto mb-4 flex h-14 w-14
          items-center justify-center
          rounded-full bg-(--bg-secondary)
        "
            >
                <Building2 className="h-7 w-7 text-(--text-muted)" />
            </div>

            <h3 className="text-base font-semibold text-(--text-primary)">
                {hasFilters ? "Ничего не найдено" : "Организаций пока нет"}
            </h3>

            <p className="mt-1 text-sm text-(--text-secondary)">
                {hasFilters
                    ? "Попробуйте изменить параметры поиска или фильтрации"
                    : "Здесь появятся созданные организации"}
            </p>
        </div>
    );
}

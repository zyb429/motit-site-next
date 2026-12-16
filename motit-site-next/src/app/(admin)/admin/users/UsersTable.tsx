
"use client";

import { useState, useTransition, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Search,
  User as UserIcon,
  Users,
  Ban,
  CheckCircle2,
  Trash2,
  Loader2,
  Pencil,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Check,
  X,
} from "lucide-react";
import { EditUserModal } from "@/components/admin/EditUserModal";
import { formatDate } from "@/lib/format-date";
import type { AdminLanguageCode } from "@/lib/i18n";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";

type Role = {
  id: number;
  name: string;
  type: string;
};

type Organization = {
  uuid: string;
  name: string;
  inn: string | null;
  role_in_company: string;
  is_primary: boolean;
  is_active: boolean;
};

type User = {
  id: number;
  username: string;
  email: string;
  full_name?: string | null;
  phone?: string | null;
  blocked?: boolean;
  confirmed?: boolean;
  createdAt: string;
  role?: Role | null;
  avatar: { id: number; url: string | null; name: string | null } | null;
  organizations?: Organization[];
};

type SortKey = "username" | "email" | "createdAt" | "organizations";
type SortDir = "asc" | "desc";

type DropdownOption = {
  value: string;
  label: string;
  description?: string;
};

interface SortHeaderProps {
  label: string;
  sortKeyName: SortKey;
  currentSortKey: SortKey;
  currentSortDir: SortDir;
  onToggle: (key: SortKey) => void;
  className?: string;
}

function SortHeader({
  label,
  sortKeyName,
  currentSortKey,
  currentSortDir,
  onToggle,
  className = "",
}: SortHeaderProps) {
  const isActive = currentSortKey === sortKeyName;

  return (
    <th
      className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-(--text-muted) ${className}`}
    >
      <button
        type="button"
        onClick={() => onToggle(sortKeyName)}
        className="inline-flex select-none items-center gap-1 whitespace-nowrap transition-colors hover:text-(--text-primary)"
      >
        {label}

        {isActive ? (
          currentSortDir === "asc" ? (
            <ArrowUp className="h-3 w-3 text-(--accent)" />
          ) : (
            <ArrowDown className="h-3 w-3 text-(--accent)" />
          )
        ) : (
          <span className="h-3 w-3 opacity-0">
            <ArrowUp className="h-3 w-3" />
          </span>
        )}
      </button>
    </th>
  );
}

/**
 * Универсальный селект:
 * Desktop — Radix Popover.
 * Mobile — Bottom Sheet через Portal.
 */
function SelectPopover({
  value,
  options,
  onChange,
  placeholder,
  ariaLabel,
  disabled = false,
  searchable = false,
  searchPlaceholder = "Поиск...",
  compact = false,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isMobile, setIsMobile] = useState(false);
  const [mounted, setMounted] = useState(false);

  const selectedOption = options.find(
    (option) => option.value === value,
  );

  const filteredOptions = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();

    if (!normalizedSearch) return options;

    return options.filter((option) => {
      return (
        option.label.toLocaleLowerCase().includes(normalizedSearch) ||
        option.description
          ?.toLocaleLowerCase()
          .includes(normalizedSearch)
      );
    });
  }, [options, search]);

  // Проверяем, что компонент смонтирован на клиенте.
  useEffect(() => {
    setMounted(true);
  }, []);

  // Определяем мобильную ширину экрана.
  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 1023px)");

    const updateViewport = () => {
      setIsMobile(mediaQuery.matches);
    };

    updateViewport();
    mediaQuery.addEventListener("change", updateViewport);

    return () => {
      mediaQuery.removeEventListener("change", updateViewport);
    };
  }, []);

  // Блокировка прокрутки страницы и закрытие по Escape.
  useEffect(() => {
    if (!open || !isMobile) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setSearch("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isMobile]);

  // При переходе на десктоп закрываем мобильную панель.
  useEffect(() => {
    if (!isMobile && open) {
      setOpen(false);
      setSearch("");
    }
  }, [isMobile, open]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);

    if (!nextOpen) {
      setSearch("");
    }
  };

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setSearch("");
  };

  const triggerClassName = compact
    ? "inline-flex h-9 w-full min-w-0 max-w-[190px] items-center justify-between gap-2 rounded-full border border-(--border) bg-(--bg-secondary) px-3 text-left text-xs font-medium text-(--text-primary) outline-none transition-colors hover:border-(--accent)/50 focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15 disabled:cursor-not-allowed disabled:opacity-50"
    : "flex h-11 w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-(--border) bg-(--bg-secondary) px-3 text-left text-sm text-(--text-primary) outline-none transition-colors hover:border-(--accent)/50 focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15 disabled:cursor-not-allowed disabled:opacity-60";

  const optionsContent = (
    <>
      {searchable && (
        <div className="relative mb-2 shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
            placeholder={searchPlaceholder}
            autoFocus
            className="h-11 w-full rounded-xl border border-(--border) bg-(--bg-secondary) pl-9 pr-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15"
          />
        </div>
      )}

      <div className="max-h-64 overflow-y-auto overscroll-contain lg:max-h-72">
        {filteredOptions.length === 0 ? (
          <p className="px-3 py-5 text-center text-sm text-(--text-muted)">
            Ничего не найдено
          </p>
        ) : (
          <div className="space-y-1">
            {filteredOptions.map((option) => {
              const isSelected = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={`flex w-full min-w-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-colors ${
                    isSelected
                      ? "bg-(--accent-dim) text-(--accent)"
                      : "text-(--text-primary) hover:bg-(--bg-secondary)"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {option.label}
                    </span>

                    {option.description && (
                      <span className="mt-0.5 block truncate text-xs text-(--text-muted)">
                        {option.description}
                      </span>
                    )}
                  </span>

                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </>
  );

  const mobileBottomSheet =
    mounted && open && isMobile
      ? createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => handleOpenChange(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              className="relative flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-(--border) bg-(--bg-card) pb-[env(safe-area-inset-bottom)] text-(--text-primary) shadow-2xl animate-in slide-in-from-bottom duration-200"
              onClick={(event) => event.stopPropagation()}
            >
              {/* Индикатор */}
              <div className="shrink-0 px-4 pt-3">
                <div className="mx-auto h-1 w-10 rounded-full bg-(--text-muted)/30" />
              </div>

              {/* Заголовок */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold">
                    {ariaLabel}
                  </h3>

                  <p className="mt-0.5 truncate text-xs text-(--text-muted)">
                    {selectedOption?.label ?? placeholder}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenChange(false)}
                  aria-label="Закрыть"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--bg-secondary) text-(--text-muted) transition-colors hover:text-(--text-primary)"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Список опций */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
                {optionsContent}
              </div>

              {/* Нижняя кнопка */}
              <div className="shrink-0 border-t border-(--border) bg-(--bg-card) p-3">
                <button
                  type="button"
                  onClick={() => handleOpenChange(false)}
                  className="h-11 w-full rounded-xl bg-(--accent) px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Готово
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {/* Desktop Popover */}
      <div className="hidden min-w-0 lg:block">
        <Popover
          open={open && !isMobile}
          onOpenChange={handleOpenChange}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              disabled={disabled}
              aria-label={ariaLabel}
              aria-expanded={open && !isMobile}
              className={triggerClassName}
            >
              <span className="min-w-0 flex-1 truncate">
                {selectedOption?.label ?? placeholder}
              </span>

              <ChevronDown
                className={`h-4 w-4 shrink-0 text-(--text-muted) transition-transform ${
                  open && !isMobile ? "rotate-180" : ""
                }`}
              />
            </button>
          </PopoverTrigger>

          <PopoverContent
            side="bottom"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className="z-[100] w-[var(--radix-popover-trigger-width)] min-w-[180px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-(--border) bg-(--bg-card) p-2 text-(--text-primary) shadow-xl"
          >
            {optionsContent}
          </PopoverContent>
        </Popover>
      </div>

      {/* Mobile trigger */}
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open && isMobile}
        onClick={() => {
          if (isMobile) {
            handleOpenChange(true);
          }
        }}
        className={`min-w-0 lg:hidden ${triggerClassName}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption?.label ?? placeholder}
        </span>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-(--text-muted) transition-transform ${
            open && isMobile ? "rotate-180" : ""
          }`}
        />
      </button>

      {mobileBottomSheet}
    </>
  );
}

interface Props {
  users: User[];
  roles: Role[];
  allOrganizations: {
    uuid: string;
    name: string;
    inn: string | null;
  }[];
  timezone?: string;
  locale?: AdminLanguageCode;
}

export function UsersTable({
  users,
  roles,
  allOrganizations,
  timezone = "Europe/Minsk",
  locale = "ru",
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [orgFilter, setOrgFilter] = useState("all");

  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const [busyId, setBusyId] = useState<number | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  const roleFilterOptions = useMemo<DropdownOption[]>(
    () => [
      { value: "all", label: "Все роли" },
      ...roles.map((role) => ({
        value: role.name,
        label: role.name,
      })),
    ],
    [roles],
  );

  const organizationFilterOptions = useMemo<DropdownOption[]>(
    () => [
      { value: "all", label: "Все организации" },
      ...allOrganizations.map((organization) => ({
        value: organization.uuid,
        label: organization.name,
        description: organization.inn
          ? `ИНН: ${organization.inn}`
          : undefined,
      })),
    ],
    [allOrganizations],
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) =>
        direction === "asc" ? "desc" : "asc",
      );
    } else {
      setSortKey(key);
      setSortDir(key === "createdAt" ? "desc" : "asc");
    }
  };

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();

    const result = users.filter((user) => {
      const matchQuery =
        !q ||
        user.username?.toLowerCase().includes(q) ||
        user.email?.toLowerCase().includes(q) ||
        user.full_name?.toLowerCase().includes(q) ||
        user.organizations?.some((organization) =>
          organization.name.toLowerCase().includes(q),
        );

      const matchRole =
        roleFilter === "all" || user.role?.name === roleFilter;

      const matchOrg =
        orgFilter === "all" ||
        user.organizations?.some(
          (organization) => organization.uuid === orgFilter,
        );

      return matchQuery && matchRole && matchOrg;
    });

    result.sort((a, b) => {
      let comparison = 0;

      switch (sortKey) {
        case "username":
          comparison = (a.username || "").localeCompare(
            b.username || "",
            "ru",
          );
          break;

        case "email":
          comparison = (a.email || "").localeCompare(
            b.email || "",
            "ru",
          );
          break;

        case "createdAt":
          comparison = a.createdAt.localeCompare(b.createdAt);
          break;

        case "organizations": {
          const aOrganization =
            a.organizations?.find(
              (organization) => organization.is_primary,
            )?.name ??
            a.organizations?.[0]?.name ??
            "";

          const bOrganization =
            b.organizations?.find(
              (organization) => organization.is_primary,
            )?.name ??
            b.organizations?.[0]?.name ??
            "";

          comparison = aOrganization.localeCompare(
            bOrganization,
            "ru",
          );
          break;
        }
      }

      return sortDir === "asc" ? comparison : -comparison;
    });

    return result;
  }, [
    users,
    query,
    roleFilter,
    orgFilter,
    sortKey,
    sortDir,
  ]);

  const updateUser = async (
    id: number,
    patch: { roleId?: number; blocked?: boolean },
  ) => {
    setError(null);
    setBusyId(id);

    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (!response.ok) {
        const responseError = await response.json().catch(() => ({}));
        throw new Error(responseError.error || "Ошибка сохранения");
      }

      startTransition(() => router.refresh());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (id: number, username: string) => {
    if (
      !confirm(
        `Удалить пользователя @${username}? Это действие необратимо.`,
      )
    ) {
      return;
    }

    setError(null);
    setBusyId(id);

    try {
      const response = await fetch(`/api/admin/users/${id}`, {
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
      setBusyId(null);
    }
  };

  const dateOpts = {
    day: "numeric" as const,
    month: "short" as const,
    year: "numeric" as const,
  };

  const renderAvatar = (user: User, size = "h-10 w-10") => {
    const displayName = user.full_name || user.username;

    return (
      <div
        className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-(--bg-secondary)`}
      >
        {user.avatar?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatar.url}
            alt={displayName}
            className="h-full w-full object-cover"
          />
        ) : (
          <UserIcon className="h-4 w-4 text-(--text-muted)" />
        )}
      </div>
    );
  };

  const renderRoleSelect = (user: User) => (
    <SelectPopover
      value={user.role ? String(user.role.id) : ""}
      options={roles.map((role) => ({
        value: String(role.id),
        label: role.name,
      }))}
      onChange={(value) => {
        if (value) {
          updateUser(user.id, { roleId: Number(value) });
        }
      }}
      placeholder="Нет роли"
      ariaLabel={`Роль пользователя ${user.username}`}
      disabled={busyId === user.id}
      compact
    />
  );

  const renderActions = (user: User) => {
    const isBusy = busyId === user.id;

    return (
      <div className="flex shrink-0 items-center gap-1">
        {isBusy && (
          <Loader2 className="h-4 w-4 animate-spin text-(--accent)" />
        )}

        <button
          type="button"
          onClick={() => setEditingUser(user)}
          disabled={isBusy}
          title="Редактировать"
          aria-label="Редактировать"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--accent-dim) hover:text-(--accent) disabled:opacity-50"
        >
          <Pencil className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            updateUser(user.id, { blocked: !user.blocked })
          }
          disabled={isBusy}
          title={user.blocked ? "Разблокировать" : "Заблокировать"}
          aria-label={user.blocked ? "Разблокировать" : "Заблокировать"}
          className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors disabled:opacity-50 ${
            user.blocked
              ? "text-(--accent) hover:bg-(--accent-dim)"
              : "text-(--text-muted) hover:bg-yellow-500/10 hover:text-yellow-400"
          }`}
        >
          {user.blocked ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Ban className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => deleteUser(user.id, user.username)}
          disabled={isBusy}
          title="Удалить"
          aria-label="Удалить"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const hasFilters = Boolean(
    query || roleFilter !== "all" || orgFilter !== "all",
  );

  return (
    <div className="min-w-0 space-y-4">
      {/* Фильтры */}
      <section className="rounded-2xl border border-(--border) bg-(--bg-card) p-3 shadow-sm sm:p-4">
        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(180px,220px)_minmax(180px,240px)]">
          <label className="relative block min-w-0">
            <span className="sr-only">Поиск пользователей</span>

            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />

            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              disabled={isPending}
              placeholder="Поиск по имени, email, username или организации..."
              className="h-11 w-full min-w-0 rounded-xl border border-(--border) bg-(--bg-secondary) px-3 pl-10 text-sm text-(--text-primary) outline-none transition-colors placeholder:text-(--text-muted) focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15 disabled:opacity-60"
            />
          </label>

          <SelectPopover
            value={roleFilter}
            options={roleFilterOptions}
            onChange={setRoleFilter}
            placeholder="Все роли"
            ariaLabel="Фильтр по роли"
            disabled={isPending}
          />

          <SelectPopover
            value={orgFilter}
            options={organizationFilterOptions}
            onChange={setOrgFilter}
            placeholder="Все организации"
            ariaLabel="Фильтр по организации"
            disabled={isPending}
            searchable
            searchPlaceholder="Поиск организации..."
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
          <div className="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}
      </section>

      {/* Мобильные карточки */}
      <div className="grid min-w-0 grid-cols-1 gap-3 md:hidden">
        {filtered.length === 0 ? (
          <EmptyUsers hasFilters={hasFilters} />
        ) : (
          filtered.map((user) => {
            const displayName = user.full_name || user.username;

            return (
              <article
                key={user.id}
                className="min-w-0 overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) p-3 shadow-sm"
              >
                <div className="flex min-w-0 items-start gap-3">
                  {renderAvatar(user, "h-11 w-11")}

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <h3 className="break-words text-sm font-semibold text-(--text-primary)">
                        {displayName}
                      </h3>

                      {user.blocked && (
                        <span className="rounded-md border border-red-500/20 bg-red-500/10 px-1.5 py-0.5 text-[10px] text-red-400">
                          Заблокирован
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 break-all text-xs text-(--text-muted)">
                      @{user.username}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid min-w-0 grid-cols-1 gap-2 border-t border-(--border) pt-3">
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-(--text-muted)">
                      Email
                    </p>

                    <p className="break-all text-xs text-(--text-secondary)">
                      {user.email || "—"}
                    </p>
                  </div>

                  {user.phone && (
                    <div className="min-w-0">
                      <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-(--text-muted)">
                        Телефон
                      </p>

                      <p className="break-words text-xs text-(--text-secondary)">
                        {user.phone}
                      </p>
                    </div>
                  )}

                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-(--text-muted)">
                      Роль
                    </span>

                    {renderRoleSelect(user)}
                  </div>

                  {user.organizations &&
                    user.organizations.length > 0 && (
                      <div className="min-w-0">
                        <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-(--text-muted)">
                          Организации
                        </p>

                        <div className="flex flex-wrap gap-1.5">
                          {user.organizations.map((organization) => (
                            <span
                              key={organization.uuid}
                              title={`${organization.name} — ${organization.role_in_company}${organization.is_primary ? " · основная" : ""}`}
                              className={`max-w-full break-words rounded-lg border px-2 py-1 text-[11px] ${
                                organization.is_primary
                                  ? "border-(--accent)/20 bg-(--accent-dim) text-(--accent)"
                                  : "border-(--border) bg-(--bg-secondary) text-(--text-secondary)"
                              }`}
                            >
                              {organization.name}
                              {organization.is_primary
                                ? " · основная"
                                : ""}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-2">
                    <div className="min-w-0">
                      <p className="text-[10px] text-(--text-muted)">
                        Регистрация
                      </p>

                      <p className="text-xs text-(--text-secondary)">
                        {formatDate(
                          user.createdAt,
                          timezone,
                          locale,
                          dateOpts,
                        )}
                      </p>
                    </div>

                    {renderActions(user)}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Таблица для планшетов и компьютеров */}
      <div className="hidden overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) shadow-sm md:block">
        {filtered.length === 0 ? (
          <EmptyUsers hasFilters={hasFilters} />
        ) : (
          <div className="w-full overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[850px]">
              <thead className="border-b border-(--border) bg-(--bg-secondary)">
                <tr>
                  <SortHeader
                    label="Пользователь"
                    sortKeyName="username"
                    currentSortKey={sortKey}
                    currentSortDir={sortDir}
                    onToggle={toggleSort}
                  />

                  <SortHeader
                    label="Email"
                    sortKeyName="email"
                    currentSortKey={sortKey}
                    currentSortDir={sortDir}
                    onToggle={toggleSort}
                  />

                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-(--text-muted)">
                    Телефон
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-(--text-muted)">
                    Роль
                  </th>

                  <SortHeader
                    label="Организации"
                    sortKeyName="organizations"
                    currentSortKey={sortKey}
                    currentSortDir={sortDir}
                    onToggle={toggleSort}
                  />

                  <SortHeader
                    label="Регистрация"
                    sortKeyName="createdAt"
                    currentSortKey={sortKey}
                    currentSortDir={sortDir}
                    onToggle={toggleSort}
                  />

                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-(--text-muted)">
                    Действия
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-(--border)">
                {filtered.map((user) => {
                  const displayName =
                    user.full_name || user.username;

                  return (
                    <tr
                      key={user.id}
                      className="transition-colors hover:bg-(--bg-secondary)/50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {renderAvatar(user, "h-9 w-9")}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="max-w-48 truncate text-sm font-medium text-(--text-primary)">
                                {displayName}
                              </span>

                              {user.blocked && (
                                <span className="shrink-0 rounded-md bg-red-500/10 px-1.5 py-0.5 text-[10px] text-red-400">
                                  Заблокирован
                                </span>
                              )}
                            </div>

                            <p className="max-w-48 truncate text-xs text-(--text-muted)">
                              @{user.username}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="max-w-56 px-4 py-3">
                        <span className="block truncate text-sm text-(--text-secondary)">
                          {user.email || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <span className="whitespace-nowrap text-sm text-(--text-secondary)">
                          {user.phone || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {renderRoleSelect(user)}
                      </td>

                      <td className="px-4 py-3">
                        {user.organizations &&
                        user.organizations.length > 0 ? (
                          <div className="flex max-w-52 flex-wrap gap-1">
                            {user.organizations
                              .slice(0, 2)
                              .map((organization) => (
                                <span
                                  key={organization.uuid}
                                  title={`${organization.name} — ${organization.role_in_company}${organization.is_primary ? " · основная" : ""}`}
                                  className={`max-w-36 truncate rounded-full border px-2 py-0.5 text-xs ${
                                    organization.is_primary
                                      ? "border-(--accent)/20 bg-(--accent-dim) text-(--accent)"
                                      : "border-(--border) bg-(--bg-secondary) text-(--text-secondary)"
                                  }`}
                                >
                                  {organization.name}
                                </span>
                              ))}

                            {user.organizations.length > 2 && (
                              <span className="self-center text-xs text-(--text-muted)">
                                +{user.organizations.length - 2}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-(--text-muted)">
                            —
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="text-xs text-(--text-secondary)">
                          {formatDate(
                            user.createdAt,
                            timezone,
                            locale,
                            dateOpts,
                          )}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          {renderActions(user)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <p className="pb-1 text-center text-xs text-(--text-muted)">
          Показано {filtered.length} из {users.length}
        </p>
      )}

      {editingUser && (
        <EditUserModal
          user={editingUser}
          allOrganizations={allOrganizations}
          onClose={() => setEditingUser(null)}
          onSaved={() => {
            setEditingUser(null);
            startTransition(() => router.refresh());
          }}
        />
      )}
    </div>
  );
}

function EmptyUsers({ hasFilters }: { hasFilters: boolean }) {
  return (
    <div className="px-4 py-10 text-center sm:px-8 sm:py-12">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-(--bg-secondary)">
        <Users className="h-7 w-7 text-(--text-muted)" />
      </div>

      <h3 className="text-base font-semibold text-(--text-primary)">
        {hasFilters ? "Ничего не найдено" : "Пользователей нет"}
      </h3>

      <p className="mt-1 text-sm text-(--text-secondary)">
        {hasFilters
          ? "Попробуйте изменить параметры фильтрации"
          : "Здесь появятся зарегистрированные пользователи"}
      </p>
    </div>
  );
}
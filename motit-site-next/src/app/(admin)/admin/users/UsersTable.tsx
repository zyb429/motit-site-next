
"use client";

import {
  useState,
  useTransition,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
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
  avatar: {
    id: number;
    url: string | null;
    name: string | null;
  } | null;
  organizations?: Organization[];
};

type SortKey =
  | "username"
  | "email"
  | "createdAt"
  | "organizations";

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
}

function SortHeader({
  label,
  sortKeyName,
  currentSortKey,
  currentSortDir,
  onToggle,
}: SortHeaderProps) {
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

/**
 * Универсальный SelectPopover.
 *
 * Desktop:
 * - Portal
 * - Автоматическое позиционирование
 * - Открытие вверх/вниз
 * - Закрытие по Escape и клику вне меню
 *
 * Mobile:
 * - Bottom Sheet
 * - Затемнение фона
 * - Блокировка прокрутки
 * - Поиск и выбор элементов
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

  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 200,
    maxHeight: 300,
    placement: "bottom" as "top" | "bottom",
  });

  const desktopTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(
    (option) => option.value === value,
  );

  const filteredOptions = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();

    if (!normalized) return options;

    return options.filter(
      (option) =>
        option.label.toLocaleLowerCase().includes(normalized) ||
        option.description
          ?.toLocaleLowerCase()
          .includes(normalized),
    );
  }, [options, search]);

  const close = useCallback(() => {
    setOpen(false);
    setSearch("");
  }, []);

  const handleOpen = () => {
    if (disabled) return;

    setSearch("");
    setOpen((current) => !current);
  };

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    close();
  };

  // Определение мобильного устройства.
  useEffect(() => {
    setMounted(true);

    const mediaQuery = window.matchMedia(
      "(max-width: 1023px)",
    );

    const updateViewport = () => {
      setIsMobile(mediaQuery.matches);
    };

    updateViewport();

    mediaQuery.addEventListener("change", updateViewport);

    return () => {
      mediaQuery.removeEventListener(
        "change",
        updateViewport,
      );
    };
  }, []);

  // Позиционирование desktop dropdown.
  useEffect(() => {
    if (!open || isMobile) return;

    const updatePosition = () => {
      const trigger = desktopTriggerRef.current;

      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();

      const padding = 12;
      const gap = 6;

      const availableBelow =
        window.innerHeight - rect.bottom - padding;

      const availableAbove = rect.top - padding;

      const placement =
        availableBelow >= 220 ||
        availableBelow >= availableAbove
          ? "bottom"
          : "top";

      const availableHeight =
        placement === "bottom"
          ? availableBelow
          : availableAbove;

      const maxHeight = Math.max(
        120,
        Math.min(320, availableHeight - gap),
      );

      const width = Math.min(
        Math.max(rect.width, 190),
        window.innerWidth - padding * 2,
      );

      const left = Math.max(
        padding,
        Math.min(
          rect.left,
          window.innerWidth - width - padding,
        ),
      );

      const top =
        placement === "bottom"
          ? rect.bottom + gap
          : Math.max(
              padding,
              rect.top - maxHeight - gap,
            );

      setPosition({
        top,
        left,
        width,
        maxHeight,
        placement,
      });
    };

    updatePosition();

    window.addEventListener("resize", updatePosition);
    window.addEventListener(
      "scroll",
      updatePosition,
      true,
    );

    return () => {
      window.removeEventListener(
        "resize",
        updatePosition,
      );

      window.removeEventListener(
        "scroll",
        updatePosition,
        true,
      );
    };
  }, [open, isMobile]);

  // Закрытие по клику вне меню и Escape.
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      const trigger = isMobile
        ? mobileTriggerRef.current
        : desktopTriggerRef.current;

      if (
        trigger?.contains(target) ||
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
      }
    };

    document.addEventListener(
      "pointerdown",
      handlePointerDown,
    );

    document.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDown,
      );

      document.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [open, isMobile, close]);

  // Блокировка прокрутки мобильной страницы.
  useEffect(() => {
    if (!open || !isMobile) return;

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow =
        previousOverflow;
    };
  }, [open, isMobile]);

  // Закрытие при переходе между мобильным и desktop.
  useEffect(() => {
    close();
  }, [isMobile, close]);

  const triggerClassName = `
    inline-flex h-11 w-full min-w-0
    items-center justify-between gap-2
    rounded-xl border border-(--border)
    bg-(--bg-secondary) px-3
    text-left text-sm font-medium
    text-(--text-primary)
    outline-none transition-all duration-200
    hover:border-(--accent)/50
    focus-visible:border-(--accent)
    focus-visible:ring-2
    focus-visible:ring-(--accent)/15
    disabled:cursor-not-allowed
    disabled:opacity-50
    ${
      compact
        ? "h-9 max-w-[190px] rounded-full px-3 text-xs"
        : ""
    }
  `;

  const renderOptions = () => (
    <>
      {searchable && (
        <div className="shrink-0 p-1">
          <div className="relative">
            <Search
              className="
                pointer-events-none absolute
                left-3 top-1/2 h-4 w-4
                -translate-y-1/2
                text-(--text-muted)
              "
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder={searchPlaceholder}
              autoFocus
              className="
                h-10 w-full rounded-lg
                border border-(--border)
                bg-(--bg-secondary)
                pl-9 pr-3 text-sm
                text-(--text-primary)
                outline-none transition-colors
                placeholder:text-(--text-muted)
                focus:border-(--accent)
                focus:ring-2
                focus:ring-(--accent)/15
              "
            />
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        {filteredOptions.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-(--text-muted)">
            Ничего не найдено
          </p>
        ) : (
          <div className="space-y-0.5">
            {filteredOptions.map((option) => {
              const selected = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() =>
                    handleSelect(option.value)
                  }
                  className={`
                    flex w-full min-w-0
                    items-center gap-3
                    rounded-lg px-3 py-2.5
                    text-left text-sm
                    transition-colors duration-150
                    ${
                      selected
                        ? "bg-(--accent-dim) text-(--accent)"
                        : "text-(--text-primary) hover:bg-(--bg-secondary)"
                    }
                  `}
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

                  {selected && (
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

  const dropdown =
    mounted && open
      ? createPortal(
          isMobile ? (
            // MOBILE BOTTOM SHEET
            <div
              className="
                fixed inset-0 z-[9999]
                flex items-end justify-center
                bg-black/50 backdrop-blur-[2px]
                animate-in fade-in duration-150
              "
              onClick={close}
            >
              <div
                ref={menuRef}
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel}
                className="
                  flex max-h-[85dvh] w-full
                  flex-col overflow-hidden
                  rounded-t-2xl
                  border border-(--border)
                  bg-(--bg-card)
                  text-(--text-primary)
                  shadow-2xl
                  animate-in slide-in-from-bottom
                  duration-200
                "
                style={{
                  paddingBottom:
                    "env(safe-area-inset-bottom)",
                }}
                onClick={(event) =>
                  event.stopPropagation()
                }
              >
                {/* Индикатор */}
                <div className="shrink-0 px-4 pb-2 pt-3">
                  <div className="mx-auto h-1 w-10 rounded-full bg-(--text-muted)/30" />
                </div>

                {/* Заголовок */}
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold">
                      {ariaLabel}
                    </h3>

                    <p className="mt-0.5 truncate text-xs text-(--text-muted)">
                      {selectedOption?.label ?? placeholder}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={close}
                    aria-label="Закрыть"
                    className="
                      flex h-9 w-9 shrink-0
                      items-center justify-center
                      rounded-full
                      bg-(--bg-secondary)
                      text-(--text-muted)
                      transition-colors
                      hover:text-(--text-primary)
                    "
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Список */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2">
                  {renderOptions()}
                </div>

                {/* Кнопка */}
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
            // DESKTOP DROPDOWN
            <div
              ref={menuRef}
              role="listbox"
              aria-label={ariaLabel}
              className="
                fixed z-[10000]
                flex flex-col overflow-hidden
                rounded-xl
                border border-(--border)
                bg-(--bg-card)
                p-1.5 text-(--text-primary)
                shadow-xl shadow-black/10
                animate-in fade-in zoom-in-95
                duration-100
              "
              style={{
                top: position.top,
                left: position.left,
                width: position.width,
                maxHeight: position.maxHeight,
                transformOrigin:
                  position.placement === "bottom"
                    ? "top"
                    : "bottom",
              }}
            >
              {renderOptions()}
            </div>
          ),
          document.body,
        )
      : null;

  return (
    <>
      {/* DESKTOP */}
      <div className="hidden min-w-0 lg:block">
        <button
          ref={desktopTriggerRef}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open && !isMobile}
          onClick={handleOpen}
          className={triggerClassName}
        >
          <span className="min-w-0 flex-1 truncate">
            {selectedOption?.label ?? placeholder}
          </span>

          <ChevronDown
            className={`
              h-4 w-4 shrink-0
              text-(--text-muted)
              transition-transform duration-200
              ${
                open && !isMobile
                  ? "rotate-180"
                  : ""
              }
            `}
          />
        </button>
      </div>

      {/* MOBILE */}
      <div className="min-w-0 lg:hidden">
        <button
          ref={mobileTriggerRef}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open && isMobile}
          onClick={handleOpen}
          className={triggerClassName}
        >
          <span className="min-w-0 flex-1 truncate">
            {selectedOption?.label ?? placeholder}
          </span>

          <ChevronDown
            className={`
              h-4 w-4 shrink-0
              text-(--text-muted)
              transition-transform duration-200
              ${
                open && isMobile
                  ? "rotate-180"
                  : ""
              }
            `}
          />
        </button>
      </div>

      {dropdown}
    </>
  );
}

// =====================================================
// USERS TABLE
// =====================================================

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

  const [sortKey, setSortKey] =
    useState<SortKey>("createdAt");

  const [sortDir, setSortDir] =
    useState<SortDir>("desc");

  const [busyId, setBusyId] =
    useState<number | null>(null);

  const [editingUser, setEditingUser] =
    useState<User | null>(null);

  const [error, setError] =
    useState<string | null>(null);

  // ===================================================
  // FILTER OPTIONS
  // ===================================================

  const roleFilterOptions = useMemo<DropdownOption[]>(
    () => [
      {
        value: "all",
        label: "Все роли",
      },
      ...roles.map((role) => ({
        value: role.name,
        label: role.name,
      })),
    ],
    [roles],
  );

  const organizationFilterOptions =
    useMemo<DropdownOption[]>(
      () => [
        {
          value: "all",
          label: "Все организации",
        },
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

  // ===================================================
  // SORT
  // ===================================================

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) =>
        direction === "asc" ? "desc" : "asc",
      );
    } else {
      setSortKey(key);
      setSortDir(
        key === "createdAt" ? "desc" : "asc",
      );
    }
  };

  // ===================================================
  // FILTERED USERS
  // ===================================================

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
        roleFilter === "all" ||
        user.role?.name === roleFilter;

      const matchOrg =
        orgFilter === "all" ||
        user.organizations?.some(
          (organization) =>
            organization.uuid === orgFilter,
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
          comparison = a.createdAt.localeCompare(
            b.createdAt,
          );
          break;

        case "organizations": {
          const aOrganization =
            a.organizations?.find(
              (organization) =>
                organization.is_primary,
            )?.name ??
            a.organizations?.[0]?.name ??
            "";

          const bOrganization =
            b.organizations?.find(
              (organization) =>
                organization.is_primary,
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

      return sortDir === "asc"
        ? comparison
        : -comparison;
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

  // ===================================================
  // UPDATE USER
  // ===================================================

  const updateUser = async (
    id: number,
    patch: {
      roleId?: number;
      blocked?: boolean;
    },
  ) => {
    setError(null);
    setBusyId(id);

    try {
      const response = await fetch(
        `/api/admin/users/${id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(patch),
        },
      );

      if (!response.ok) {
        const responseError = await response
          .json()
          .catch(() => ({}));

        throw new Error(
          responseError.error || "Ошибка сохранения",
        );
      }

      startTransition(() => router.refresh());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Ошибка",
      );
    } finally {
      setBusyId(null);
    }
  };

  // ===================================================
  // DELETE USER
  // ===================================================

  const deleteUser = async (
    id: number,
    username: string,
  ) => {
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
      const response = await fetch(
        `/api/admin/users/${id}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        const responseError = await response
          .json()
          .catch(() => ({}));

        throw new Error(
          responseError.error || "Ошибка удаления",
        );
      }

      startTransition(() => router.refresh());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Ошибка",
      );
    } finally {
      setBusyId(null);
    }
  };

  // ===================================================
  // DATE OPTIONS
  // ===================================================

  const dateOpts = {
    day: "numeric" as const,
    month: "short" as const,
    year: "numeric" as const,
  };

  // ===================================================
  // AVATAR
  // ===================================================

  const renderAvatar = (
    user: User,
    size = "h-10 w-10",
  ) => {
    const displayName =
      user.full_name || user.username;

    return (
      <div
        className={`
          flex ${size} shrink-0
          items-center justify-center
          overflow-hidden rounded-full
          border border-(--border)
          bg-(--bg-secondary)
        `}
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

  // ===================================================
  // ROLE SELECT
  // ===================================================

  const renderRoleSelect = (user: User) => (
    <SelectPopover
      value={user.role ? String(user.role.id) : ""}
      options={roles.map((role) => ({
        value: String(role.id),
        label: role.name,
      }))}
      onChange={(value) => {
        if (value) {
          updateUser(user.id, {
            roleId: Number(value),
          });
        }
      }}
      placeholder="Нет роли"
      ariaLabel={`Роль пользователя ${user.username}`}
      disabled={busyId === user.id}
      compact
    />
  );

  // ===================================================
  // ACTIONS
  // ===================================================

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
            updateUser(user.id, {
              blocked: !user.blocked,
            })
          }
          disabled={isBusy}
          title={
            user.blocked
              ? "Разблокировать"
              : "Заблокировать"
          }
          aria-label={
            user.blocked
              ? "Разблокировать"
              : "Заблокировать"
          }
          className={`
            flex h-9 w-9 items-center justify-center
            rounded-lg transition-colors
            disabled:opacity-50
            ${
              user.blocked
                ? "text-(--accent) hover:bg-(--accent-dim)"
                : "text-(--text-muted) hover:bg-yellow-500/10 hover:text-yellow-400"
            }
          `}
        >
          {user.blocked ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Ban className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() =>
            deleteUser(user.id, user.username)
          }
          disabled={isBusy}
          title="Удалить"
          aria-label="Удалить"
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

  // ===================================================
  // FILTER STATE
  // ===================================================

  const hasFilters = Boolean(
    query ||
      roleFilter !== "all" ||
      orgFilter !== "all",
  );

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <div className="min-w-0 space-y-4">
      {/* ============================================= */}
      {/* FILTERS */}
      {/* ============================================= */}

      <section
        className="
          rounded-2xl border border-(--border)
          bg-(--bg-card) p-3 shadow-sm
          sm:p-4
        "
      >
        <div
          className="
            grid min-w-0 grid-cols-1 gap-3
            md:grid-cols-[minmax(0,1fr)_minmax(180px,220px)_minmax(180px,240px)]
          "
        >
          {/* Search */}
          <label className="relative block min-w-0">
            <span className="sr-only">
              Поиск пользователей
            </span>

            <Search
              className="
                pointer-events-none absolute
                left-3 top-1/2 h-4 w-4
                -translate-y-1/2
                text-(--text-muted)
              "
            />

            <input
              type="search"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
              disabled={isPending}
              placeholder="Поиск по имени, email, username или организации..."
              className="
                h-11 w-full min-w-0
                rounded-xl border border-(--border)
                bg-(--bg-secondary)
                px-3 pl-10 text-sm
                text-(--text-primary)
                outline-none transition-colors
                placeholder:text-(--text-muted)
                focus:border-(--accent)
                focus:ring-2
                focus:ring-(--accent)/15
                disabled:opacity-60
              "
            />
          </label>

          {/* Role */}
          <SelectPopover
            value={roleFilter}
            options={roleFilterOptions}
            onChange={setRoleFilter}
            placeholder="Все роли"
            ariaLabel="Фильтр по роли"
            disabled={isPending}
          />

          {/* Organization */}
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
          <div
            className="
              mt-3 rounded-xl
              border border-red-500/20
              bg-red-500/10 p-3
              text-sm text-red-400
            "
          >
            {error}
          </div>
        )}
      </section>

      {/* ============================================= */}
      {/* MOBILE USER CARDS */}
      {/* ============================================= */}

      <div className="grid min-w-0 grid-cols-1 gap-3 md:hidden">
        {filtered.length === 0 ? (
          <EmptyUsers hasFilters={hasFilters} />
        ) : (
          filtered.map((user) => {
            const displayName =
              user.full_name || user.username;

            return (
              <article
                key={user.id}
                className="
                  min-w-0 overflow-hidden
                  rounded-2xl border border-(--border)
                  bg-(--bg-card) p-3 shadow-sm
                  transition-colors
                "
              >
                {/* User header */}
                <div className="flex min-w-0 items-start gap-3">
                  {renderAvatar(user, "h-11 w-11")}

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <h3 className="break-words text-sm font-semibold text-(--text-primary)">
                        {displayName}
                      </h3>

                      {user.blocked && (
                        <span
                          className="
                            rounded-md border
                            border-red-500/20
                            bg-red-500/10
                            px-1.5 py-0.5
                            text-[10px] font-medium
                            text-red-400
                          "
                        >
                          Заблокирован
                        </span>
                      )}
                    </div>

                    <p className="mt-0.5 break-all text-xs text-(--text-muted)">
                      @{user.username}
                    </p>
                  </div>
                </div>

                {/* User information */}
                <div
                  className="
                    mt-3 grid min-w-0 grid-cols-1 gap-3
                    border-t border-(--border) pt-3
                  "
                >
                  {/* Email */}
                  <div className="min-w-0">
                    <p
                      className="
                        mb-1 text-[10px] font-semibold
                        uppercase tracking-wider
                        text-(--text-muted)
                      "
                    >
                      Email
                    </p>

                    <p className="break-all text-xs text-(--text-secondary)">
                      {user.email || "—"}
                    </p>
                  </div>

                  {/* Phone */}
                  {user.phone && (
                    <div className="min-w-0">
                      <p
                        className="
                          mb-1 text-[10px] font-semibold
                          uppercase tracking-wider
                          text-(--text-muted)
                        "
                      >
                        Телефон
                      </p>

                      <p className="break-words text-xs text-(--text-secondary)">
                        {user.phone}
                      </p>
                    </div>
                  )}

                  {/* Role */}
                  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-(--text-muted)">
                      Роль
                    </span>

                    {renderRoleSelect(user)}
                  </div>

                  {/* Organizations */}
                  {user.organizations &&
                    user.organizations.length > 0 && (
                      <div className="min-w-0">
                        <p
                          className="
                            mb-2 text-[10px] font-semibold
                            uppercase tracking-wider
                            text-(--text-muted)
                          "
                        >
                          Организации
                        </p>

                        <div className="flex flex-wrap gap-1.5">
                          {user.organizations.map(
                            (organization) => (
                              <span
                                key={organization.uuid}
                                title={`
                                  ${organization.name}
                                  — ${organization.role_in_company}
                                  ${
                                    organization.is_primary
                                      ? " · основная"
                                      : ""
                                  }
                                `}
                                className={`
                                  max-w-full break-words
                                  rounded-lg border px-2 py-1
                                  text-[11px]
                                  ${
                                    organization.is_primary
                                      ? "border-(--accent)/20 bg-(--accent-dim) text-(--accent)"
                                      : "border-(--border) bg-(--bg-secondary) text-(--text-secondary)"
                                  }
                                `}
                              >
                                {organization.name}
                                {organization.is_primary
                                  ? " · основная"
                                  : ""}
                              </span>
                            ),
                          )}
                        </div>
                      </div>
                    )}

                  {/* Registration and actions */}
                  <div
                    className="
                      flex flex-wrap items-center
                      justify-between gap-2
                      border-t border-(--border) pt-3
                    "
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-(--text-muted)">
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

      {/* ============================================= */}
      {/* DESKTOP TABLE */}
      {/* ============================================= */}

      <div
        className="
          hidden overflow-hidden
          rounded-2xl border border-(--border)
          bg-(--bg-card) shadow-sm
          md:block
        "
      >
        {filtered.length === 0 ? (
          <EmptyUsers hasFilters={hasFilters} />
        ) : (
          <div className="w-full overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[850px]">
              <thead
                className="
                  border-b border-(--border)
                  bg-(--bg-secondary)
                "
              >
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

                  <th
                    className="
                      px-4 py-3 text-left
                      text-xs font-semibold
                      uppercase tracking-wider
                      text-(--text-muted)
                    "
                  >
                    Телефон
                  </th>

                  <th
                    className="
                      px-4 py-3 text-left
                      text-xs font-semibold
                      uppercase tracking-wider
                      text-(--text-muted)
                    "
                  >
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

                  <th
                    className="
                      px-4 py-3 text-right
                      text-xs font-semibold
                      uppercase tracking-wider
                      text-(--text-muted)
                    "
                  >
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
                      className="
                        transition-colors
                        hover:bg-(--bg-secondary)/50
                      "
                    >
                      {/* User */}
                      <td className="px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {renderAvatar(user, "h-9 w-9")}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="max-w-48 truncate text-sm font-medium text-(--text-primary)">
                                {displayName}
                              </span>

                              {user.blocked && (
                                <span
                                  className="
                                    shrink-0 rounded-md
                                    bg-red-500/10
                                    px-1.5 py-0.5
                                    text-[10px]
                                    font-medium text-red-400
                                  "
                                >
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

                      {/* Email */}
                      <td className="max-w-56 px-4 py-3">
                        <span className="block truncate text-sm text-(--text-secondary)">
                          {user.email || "—"}
                        </span>
                      </td>

                      {/* Phone */}
                      <td className="px-4 py-3">
                        <span className="whitespace-nowrap text-sm text-(--text-secondary)">
                          {user.phone || "—"}
                        </span>
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3">
                        {renderRoleSelect(user)}
                      </td>

                      {/* Organizations */}
                      <td className="px-4 py-3">
                        {user.organizations &&
                        user.organizations.length > 0 ? (
                          <div className="flex max-w-52 flex-wrap gap-1">
                            {user.organizations
                              .slice(0, 2)
                              .map((organization) => (
                                <span
                                  key={organization.uuid}
                                  title={`
                                    ${organization.name}
                                    — ${organization.role_in_company}
                                    ${
                                      organization.is_primary
                                        ? " · основная"
                                        : ""
                                    }
                                  `}
                                  className={`
                                    max-w-36 truncate
                                    rounded-full border
                                    px-2 py-0.5 text-xs
                                    ${
                                      organization.is_primary
                                        ? "border-(--accent)/20 bg-(--accent-dim) text-(--accent)"
                                        : "border-(--border) bg-(--bg-secondary) text-(--text-secondary)"
                                    }
                                  `}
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

                      {/* Registration */}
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

                      {/* Actions */}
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

      {/* ============================================= */}
      {/* RESULTS COUNT */}
      {/* ============================================= */}

      {filtered.length > 0 && (
        <p className="pb-1 text-center text-xs text-(--text-muted)">
          Показано {filtered.length} из {users.length}
        </p>
      )}

      {/* ============================================= */}
      {/* EDIT USER MODAL */}
      {/* ============================================= */}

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

// =====================================================
// EMPTY USERS
// =====================================================

function EmptyUsers({
  hasFilters,
}: {
  hasFilters: boolean;
}) {
  return (
    <div className="px-4 py-10 text-center sm:px-8 sm:py-12">
      <div
        className="
          mx-auto mb-4 flex h-14 w-14
          items-center justify-center
          rounded-full bg-(--bg-secondary)
        "
      >
        <Users className="h-7 w-7 text-(--text-muted)" />
      </div>

      <h3 className="text-base font-semibold text-(--text-primary)">
        {hasFilters
          ? "Ничего не найдено"
          : "Пользователей нет"}
      </h3>

      <p className="mt-1 text-sm text-(--text-secondary)">
        {hasFilters
          ? "Попробуйте изменить параметры фильтрации"
          : "Здесь появятся зарегистрированные пользователи"}
      </p>
    </div>
  );
}
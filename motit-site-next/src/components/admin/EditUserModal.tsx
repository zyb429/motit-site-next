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
import {
    Loader2,
    X,
    Star,
    Trash2,
    Search,
    ChevronDown,
    Check,
} from "lucide-react";
import { PasswordInput } from "../ui/PasswordInput";

type UserOrganization = {
    uuid: string;
    name: string;
    inn: string | null;
    role_in_company: string;
    is_primary: boolean;
    is_active: boolean;
};

type OrganizationOption = {
    uuid: string;
    name: string;
    inn: string | null;
};

type User = {
    id: number;
    username: string;
    email: string;
    full_name?: string | null;
    phone?: string | null;
    blocked?: boolean;
    organizations?: UserOrganization[];
};

interface Props {
    user: User;
    allOrganizations: OrganizationOption[];
    onClose: () => void;
    onSaved: () => void;
}

type PopupOption = {
    value: string;
    label: string;
    description?: string;
};

// =====================================================
// FIX: SSR-safe детекция через useSyncExternalStore
// =====================================================

const emptySubscribe = () => () => {};

function useMounted() {
    return useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false,
    );
}

function useIsMobile(breakpoint = 1023) {
    return useSyncExternalStore(
        (callback) => {
            const mediaQuery = window.matchMedia(
                `(max-width: ${breakpoint}px)`,
            );
            mediaQuery.addEventListener("change", callback);
            return () => mediaQuery.removeEventListener("change", callback);
        },
        () => window.matchMedia(`(max-width: ${breakpoint}px)`).matches,
        () => false,
    );
}

function OrganizationSelect({
    value,
    options,
    onChange,
    disabled = false,
}: {
    value: string;
    options: PopupOption[];
    onChange: (value: string) => void;
    disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const mounted = useMounted();
    const isMobile = useIsMobile();

    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const [position, setPosition] = useState({
        top: 0,
        left: 0,
        width: 240,
        maxHeight: 300,
        placement: "bottom" as "top" | "bottom",
    });

    const selected = options.find((option) => option.value === value);

    const filteredOptions = useMemo(() => {
        const normalized = search.trim().toLocaleLowerCase();

        if (!normalized) return options;

        return options.filter(
            (option) =>
                option.label.toLocaleLowerCase().includes(normalized) ||
                option.description?.toLocaleLowerCase().includes(normalized),
        );
    }, [options, search]);

    const close = useCallback(() => {
        setOpen(false);
        setSearch("");
    }, []);

    useEffect(() => {
        if (!open || isMobile) return;

        const updatePosition = () => {
            const trigger = triggerRef.current;

            if (!trigger) return;

            const rect = trigger.getBoundingClientRect();
            const padding = 12;
            const gap = 6;

            const availableBelow = window.innerHeight - rect.bottom - padding;

            const availableAbove = rect.top - padding;

            const placement =
                availableBelow >= 220 || availableBelow >= availableAbove
                    ? "bottom"
                    : "top";

            const availableHeight =
                placement === "bottom" ? availableBelow : availableAbove;

            const maxHeight = Math.max(
                140,
                Math.min(320, availableHeight - gap),
            );

            const width = Math.min(
                Math.max(rect.width, 220),
                window.innerWidth - padding * 2,
            );

            const left = Math.max(
                padding,
                Math.min(rect.left, window.innerWidth - width - padding),
            );

            const top =
                placement === "bottom"
                    ? rect.bottom + gap
                    : Math.max(padding, rect.top - maxHeight - gap);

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
        window.addEventListener("scroll", updatePosition, true);

        return () => {
            window.removeEventListener("resize", updatePosition);
            window.removeEventListener("scroll", updatePosition, true);
        };
    }, [open, isMobile]);

    useEffect(() => {
        if (!open) return;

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
            }
        };

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, close]);

    useEffect(() => {
        if (!open || !isMobile) return;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [open, isMobile]);

    // FIX: закрытие при смене режима — синхронизация с matchMedia.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- синхронизация с matchMedia
        close();
    }, [isMobile, close]);

    const handleSelect = (nextValue: string) => {
        onChange(nextValue);
        close();
    };

    const popup =
        mounted && open
            ? createPortal(
                  isMobile ? (
                      <div
                          className="fixed inset-0 z-[10002] flex items-end justify-center bg-black/50 backdrop-blur-[2px] animate-in fade-in duration-150"
                          onClick={close}
                      >
                          <div
                              ref={menuRef}
                              role="dialog"
                              aria-modal="true"
                              aria-label="Выбор организации"
                              className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-(--border) bg-(--bg-card) text-(--text-primary) shadow-2xl animate-in slide-in-from-bottom duration-200"
                              style={{
                                  paddingBottom: "env(safe-area-inset-bottom)",
                              }}
                              onClick={(event) => event.stopPropagation()}
                          >
                              <div className="shrink-0 px-4 pb-2 pt-3">
                                  <div className="mx-auto h-1 w-10 rounded-full bg-(--text-muted)/30" />
                              </div>

                              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-3">
                                  <div className="min-w-0">
                                      <h3 className="text-sm font-semibold text-(--text-primary)">
                                          Выберите организацию
                                      </h3>
                                      <p className="mt-0.5 truncate text-xs text-(--text-muted)">
                                          {selected?.label ?? "Не выбрана"}
                                      </p>
                                  </div>

                                  <button
                                      type="button"
                                      onClick={close}
                                      aria-label="Закрыть"
                                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--bg-secondary) text-(--text-muted) transition-colors hover:text-(--text-primary)"
                                  >
                                      <X className="h-4 w-4" />
                                  </button>
                              </div>

                              <div className="shrink-0 p-3">
                                  <div className="relative">
                                      <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />

                                      <input
                                          type="search"
                                          value={search}
                                          onChange={(event) =>
                                              setSearch(event.target.value)
                                          }
                                          placeholder="Поиск организации..."
                                          autoFocus
                                          className="block h-11 w-full appearance-none rounded-xl border border-(--border) bg-(--bg-secondary) pl-10 pr-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/15"
                                      />
                                  </div>
                              </div>

                              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
                                  {filteredOptions.length === 0 ? (
                                      <p className="px-3 py-8 text-center text-sm text-(--text-muted)">
                                          Ничего не найдено
                                      </p>
                                  ) : (
                                      <div className="space-y-1">
                                          {filteredOptions.map((option) => {
                                              const isSelected =
                                                  option.value === value;

                                              return (
                                                  <button
                                                      key={option.value}
                                                      type="button"
                                                      onClick={() =>
                                                          handleSelect(
                                                              option.value,
                                                          )
                                                      }
                                                      className={`flex w-full min-w-0 items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${
                                                          isSelected
                                                              ? "bg-(--accent-dim) text-(--accent)"
                                                              : "text-(--text-primary) hover:bg-(--bg-secondary)"
                                                      }`}
                                                  >
                                                      <span className="min-w-0 flex-1">
                                                          <span className="block truncate text-sm font-medium">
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

                                                      {isSelected && (
                                                          <Check className="h-4 w-4 shrink-0" />
                                                      )}
                                                  </button>
                                              );
                                          })}
                                      </div>
                                  )}
                              </div>

                              <div className="shrink-0 border-t border-(--border) p-3">
                                  <button
                                      type="button"
                                      onClick={close}
                                      className="h-11 w-full rounded-xl bg-(--accent) px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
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
                          aria-label="Выбор организации"
                          className="fixed z-[10003] flex flex-col overflow-hidden rounded-xl border border-(--border) bg-(--bg-card) p-1.5 text-(--text-primary) shadow-xl shadow-black/10 animate-in fade-in zoom-in-95 duration-100"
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
                          <div className="shrink-0 p-1">
                              <div className="relative">
                                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />

                                  <input
                                      type="search"
                                      value={search}
                                      onChange={(event) =>
                                          setSearch(event.target.value)
                                      }
                                      placeholder="Поиск организации..."
                                      autoFocus
                                      className="block h-10 w-full appearance-none rounded-lg border border-(--border) bg-(--bg-secondary) pl-9 pr-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) focus:border-(--accent)"
                                  />
                              </div>
                          </div>

                          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
                              {filteredOptions.length === 0 ? (
                                  <p className="px-3 py-6 text-center text-sm text-(--text-muted)">
                                      Ничего не найдено
                                  </p>
                              ) : (
                                  <div className="space-y-0.5">
                                      {filteredOptions.map((option) => {
                                          const isSelected =
                                              option.value === value;

                                          return (
                                              <button
                                                  key={option.value}
                                                  type="button"
                                                  role="option"
                                                  aria-selected={isSelected}
                                                  onClick={() =>
                                                      handleSelect(option.value)
                                                  }
                                                  className={`flex w-full min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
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
                                                          <span className="mt-0.5 block text-xs text-(--text-muted)">
                                                              {
                                                                  option.description
                                                              }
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
                      </div>
                  ),
                  document.body,
              )
            : null;

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                disabled={disabled}
                aria-haspopup={isMobile ? "dialog" : "listbox"}
                aria-expanded={open}
                onClick={() => {
                    if (disabled) return;
                    setSearch("");
                    setOpen((current) => !current);
                }}
                className="flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-(--border) bg-(--bg-secondary) px-3 text-left text-sm text-(--text-primary) outline-none transition-colors hover:border-(--accent)/50 focus-visible:border-(--accent) focus-visible:ring-2 focus-visible:ring-(--accent)/15 disabled:cursor-not-allowed disabled:opacity-50"
            >
                <span className="min-w-0 flex-1 truncate">
                    {selected?.label ?? "— Выберите организацию —"}
                </span>

                <ChevronDown
                    className={`h-4 w-4 shrink-0 text-(--text-muted) transition-transform ${
                        open ? "rotate-180" : ""
                    }`}
                />
            </button>

            {popup}
        </>
    );
}

export function EditUserModal({
    user,
    allOrganizations,
    onClose,
    onSaved,
}: Props) {
    const [form, setForm] = useState({
        username: user.username,
        email: user.email,
        full_name: user.full_name ?? "",
        phone: user.phone ?? "",
    });

    const [password, setPassword] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [organizations, setOrganizations] = useState<UserOrganization[]>(
        user.organizations ?? [],
    );

    const [orgError, setOrgError] = useState<string | null>(null);
    const [orgBusy, setOrgBusy] = useState<string | null>(null);
    const [addingOrgUuid, setAddingOrgUuid] = useState("");
    const [addingRole, setAddingRole] = useState("member");
    const [addingPrimary, setAddingPrimary] = useState(false);

    const availableOrganizations = allOrganizations.filter(
        (organization) =>
            !organizations.some(
                (userOrganization) =>
                    userOrganization.uuid === organization.uuid,
            ),
    );

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        setSaving(true);
        setError(null);

        try {
            const payload: Record<string, unknown> = { ...form };

            if (password.trim()) {
                if (password.trim().length < 8) {
                    throw new Error("Пароль должен быть не короче 8 символов");
                }

                payload.password = password.trim();
            }

            const response = await fetch(`/api/admin/users/${user.id}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || "Ошибка сохранения");
            }

            onSaved();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ошибка");
        } finally {
            setSaving(false);
        }
    };

    const addOrganization = async () => {
        if (!addingOrgUuid || orgBusy !== null) return;

        setOrgError(null);
        setOrgBusy("__add__");

        try {
            const response = await fetch(
                `/api/admin/users/${user.id}/organizations`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        organizationUuid: addingOrgUuid,
                        roleInCompany: addingRole,
                        isPrimary: addingPrimary,
                    }),
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Ошибка привязки");
            }

            if (!data.link) {
                throw new Error("Сервер не вернул данные организации");
            }

            setOrganizations((previous) => [
                ...previous.map((organization) => ({
                    ...organization,
                    is_primary: data.link.is_primary
                        ? false
                        : organization.is_primary,
                })),
                data.link,
            ]);

            setAddingOrgUuid("");
            setAddingRole("member");
            setAddingPrimary(false);
        } catch (e) {
            setOrgError(e instanceof Error ? e.message : "Ошибка");
        } finally {
            setOrgBusy(null);
        }
    };

    const removeOrganization = async (orgUuid: string, name: string) => {
        if (orgBusy !== null) return;

        if (!confirm(`Отвязать организацию «${name}»?`)) return;

        setOrgError(null);
        setOrgBusy(orgUuid);

        try {
            const response = await fetch(
                `/api/admin/users/${user.id}/organizations/${orgUuid}`,
                { method: "DELETE" },
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || "Ошибка отвязки");
            }

            setOrganizations((previous) =>
                previous.filter(
                    (organization) => organization.uuid !== orgUuid,
                ),
            );
        } catch (e) {
            setOrgError(e instanceof Error ? e.message : "Ошибка");
        } finally {
            setOrgBusy(null);
        }
    };

    const makePrimary = async (orgUuid: string) => {
        if (orgBusy !== null) return;

        setOrgError(null);
        setOrgBusy(orgUuid);

        try {
            const response = await fetch(
                `/api/admin/users/${user.id}/organizations/${orgUuid}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ isPrimary: true }),
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Ошибка");
            }

            setOrganizations((previous) =>
                previous.map((organization) => ({
                    ...organization,
                    is_primary: organization.uuid === orgUuid,
                })),
            );
        } catch (e) {
            setOrgError(e instanceof Error ? e.message : "Ошибка");
        } finally {
            setOrgBusy(null);
        }
    };

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-user-modal-title"
                className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-(--border) bg-(--bg-card) shadow-2xl animate-in slide-in-from-bottom duration-200 sm:max-h-[90dvh] sm:max-w-md sm:rounded-xl sm:animate-in sm:fade-in-0 sm:zoom-in-95"
                onClick={(event) => event.stopPropagation()}
            >
                {/* Заголовок */}
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-4">
                    <div className="min-w-0">
                        <h2
                            id="edit-user-modal-title"
                            className="text-lg font-semibold text-(--text-primary)"
                        >
                            Редактировать пользователя
                        </h2>

                        <p className="mt-0.5 truncate text-xs text-(--text-muted)">
                            {user.username}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="shrink-0 rounded-lg p-2 text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary) disabled:opacity-50"
                        aria-label="Закрыть"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Форма */}
                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col overflow-hidden"
                >
                    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 [scrollbar-width:thin]">
                        {error && (
                            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                                {error}
                            </div>
                        )}

                        <Field label="Username">
                            <input
                                type="text"
                                value={form.username}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        username: event.target.value,
                                    })
                                }
                                className="w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                                required
                                minLength={3}
                                disabled={saving}
                            />
                        </Field>

                        <Field label="Email">
                            <input
                                type="email"
                                value={form.email}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        email: event.target.value,
                                    })
                                }
                                className="w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                                required
                                disabled={saving}
                            />
                        </Field>

                        <Field label="Полное имя">
                            <input
                                type="text"
                                value={form.full_name}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        full_name: event.target.value,
                                    })
                                }
                                className="w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                                disabled={saving}
                            />
                        </Field>

                        <Field label="Телефон">
                            <input
                                type="tel"
                                value={form.phone}
                                onChange={(event) =>
                                    setForm({
                                        ...form,
                                        phone: event.target.value,
                                    })
                                }
                                className="w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                                disabled={saving}
                            />
                        </Field>

                        {/* Пароль */}
                        <div className="mt-1 border-t border-(--border) pt-3">
                            <p className="mb-3 text-xs text-(--text-muted)">
                                Оставьте пустым, чтобы не менять пароль
                            </p>

                            <Field label="Новый пароль">
                                <PasswordInput
                                    value={password}
                                    onChange={setPassword}
                                    placeholder="Минимум 8 символов"
                                    minLength={8}
                                    autoComplete="new-password"
                                    disabled={saving}
                                />
                            </Field>
                        </div>

                        {/* Организации */}
                        <div className="mt-1 border-t border-(--border) pt-3">
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <p className="text-xs font-medium text-(--text-muted)">
                                    Организации
                                </p>

                                <span className="rounded-full bg-(--bg-secondary) px-2 py-0.5 text-[10px] text-(--text-muted)">
                                    {organizations.length}
                                </span>
                            </div>

                            {orgError && (
                                <div className="mb-2 rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-xs text-red-400">
                                    {orgError}
                                </div>
                            )}

                            {organizations.length > 0 ? (
                                <ul className="mb-3 space-y-1.5">
                                    {organizations.map((org) => (
                                        <li
                                            key={org.uuid}
                                            className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-(--border) bg-(--bg-secondary) px-3 py-2"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate text-sm font-medium text-(--text-primary)">
                                                    {org.name}
                                                </div>

                                                <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-(--text-muted)">
                                                    <span>
                                                        {org.role_in_company}
                                                    </span>

                                                    {org.is_primary && (
                                                        <span className="inline-flex items-center gap-1 text-(--accent)">
                                                            <Star className="h-3 w-3 fill-current" />
                                                            Основная
                                                        </span>
                                                    )}

                                                    {!org.is_active && (
                                                        <span className="text-amber-500">
                                                            Неактивна
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="flex shrink-0 items-center gap-1">
                                                {!org.is_primary && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            makePrimary(
                                                                org.uuid,
                                                            )
                                                        }
                                                        disabled={
                                                            orgBusy !== null
                                                        }
                                                        title="Сделать основной"
                                                        aria-label="Сделать основной"
                                                        className="flex h-9 w-9 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--accent-dim) hover:text-(--accent) disabled:opacity-50"
                                                    >
                                                        {orgBusy ===
                                                        org.uuid ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <Star className="h-4 w-4" />
                                                        )}
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        removeOrganization(
                                                            org.uuid,
                                                            org.name,
                                                        )
                                                    }
                                                    disabled={orgBusy !== null}
                                                    title="Отвязать"
                                                    aria-label="Отвязать"
                                                    className="flex h-9 w-9 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                                                >
                                                    {orgBusy === org.uuid ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <Trash2 className="h-4 w-4" />
                                                    )}
                                                </button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="mb-3 rounded-lg bg-(--bg-secondary) px-3 py-3 text-center text-xs text-(--text-muted)">
                                    Нет привязанных организаций
                                </p>
                            )}

                            {availableOrganizations.length > 0 ? (
                                <div className="space-y-2 rounded-xl border border-(--border) p-3">
                                    <p className="text-xs font-medium text-(--text-secondary)">
                                        Добавить организацию
                                    </p>

                                    <OrganizationSelect
                                        value={addingOrgUuid}
                                        options={availableOrganizations.map(
                                            (organization) => ({
                                                value: organization.uuid,
                                                label: organization.name,
                                                description: organization.inn
                                                    ? `ИНН: ${organization.inn}`
                                                    : undefined,
                                            }),
                                        )}
                                        onChange={setAddingOrgUuid}
                                        disabled={orgBusy !== null}
                                    />

                                    <div className="flex min-w-0 items-center gap-2">
                                        <input
                                            type="text"
                                            value={addingRole}
                                            onChange={(event) =>
                                                setAddingRole(
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Роль (member)"
                                            disabled={orgBusy !== null}
                                            className="h-10 min-w-0 flex-1 rounded-lg border border-(--border) bg-(--bg-secondary) px-3 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                                        />

                                        <label className="flex shrink-0 items-center gap-1.5 text-xs text-(--text-secondary)">
                                            <input
                                                type="checkbox"
                                                checked={addingPrimary}
                                                onChange={(event) =>
                                                    setAddingPrimary(
                                                        event.target.checked,
                                                    )
                                                }
                                                disabled={orgBusy !== null}
                                                className="accent-(--accent)"
                                            />
                                            Осн.
                                        </label>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={addOrganization}
                                        disabled={
                                            !addingOrgUuid || orgBusy !== null
                                        }
                                        className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-(--accent-dim) px-3 text-sm font-medium text-(--accent) transition-colors hover:bg-(--accent) hover:text-(--bg-primary) disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {orgBusy === "__add__" ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : null}
                                        Привязать организацию
                                    </button>
                                </div>
                            ) : (
                                <p className="text-xs text-(--text-muted)">
                                    Все доступные организации уже привязаны
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Закреплённые кнопки */}
                    <div className="flex shrink-0 justify-end gap-2 border-t border-(--border) bg-(--bg-card) px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="rounded-lg px-4 py-2 text-sm text-(--text-secondary) transition-colors hover:bg-(--bg-secondary) disabled:opacity-50"
                        >
                            Отмена
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 rounded-lg bg-(--accent) px-4 py-2 text-sm font-medium text-(--bg-primary) transition-opacity hover:opacity-90 disabled:opacity-50"
                        >
                            {saving && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            Сохранить
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block">
            <span className="mb-1 block text-xs font-medium text-(--text-muted)">
                {label}
            </span>
            {children}
        </label>
    );
}


"use client";

import { useState } from "react";
import { Loader2, X, Star, Trash2 } from "lucide-react";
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
    (o) => !organizations.some((uo) => uo.uuid === o.uuid),
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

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

      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Ошибка сохранения");
      }

      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setSaving(false);
    }
  };

  const addOrganization = async () => {
    if (!addingOrgUuid) return;

    setOrgError(null);
    setOrgBusy("__add__");

    try {
      const res = await fetch(`/api/admin/users/${user.id}/organizations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationUuid: addingOrgUuid,
          roleInCompany: addingRole,
          isPrimary: addingPrimary,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "Ошибка привязки");
      }

      if (data.link.is_primary) {
        setOrganizations((prev) =>
          prev.map((o) => ({ ...o, is_primary: false })),
        );
      }

      setOrganizations((prev) => [...prev, data.link]);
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
    if (!confirm(`Отвязать организацию «${name}»?`)) return;

    setOrgError(null);
    setOrgBusy(orgUuid);

    try {
      const res = await fetch(
        `/api/admin/users/${user.id}/organizations/${orgUuid}`,
        { method: "DELETE" },
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Ошибка отвязки");
      }

      setOrganizations((prev) => prev.filter((o) => o.uuid !== orgUuid));
    } catch (e) {
      setOrgError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setOrgBusy(null);
    }
  };

  const makePrimary = async (orgUuid: string) => {
    setOrgError(null);
    setOrgBusy(orgUuid);

    try {
      const res = await fetch(
        `/api/admin/users/${user.id}/organizations/${orgUuid}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isPrimary: true }),
        },
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Ошибка");
      }

      setOrganizations((prev) =>
        prev.map((o) => ({ ...o, is_primary: o.uuid === orgUuid })),
      );
    } catch (e) {
      setOrgError(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setOrgBusy(null);
    }
  };

  return (
    <div
      className="
        fixed inset-0 z-[9999]
        flex items-end justify-center
        bg-black/60
        sm:items-center sm:p-4
      "
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-user-modal-title"
        className="
          flex w-full flex-col
          max-h-[92dvh]
          overflow-hidden
          rounded-t-2xl
          border border-(--border)
          bg-(--bg-card)
          shadow-2xl
          animate-in slide-in-from-bottom duration-200

          sm:max-w-md
          sm:rounded-xl
          sm:max-h-[90dvh]
          sm:animate-in sm:fade-in-0 sm:zoom-in-95
        "
        onClick={(e) => e.stopPropagation()}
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
            className="
              shrink-0 rounded-lg p-2
              text-(--text-muted)
              transition-colors
              hover:bg-(--bg-secondary)
              hover:text-(--text-primary)
              disabled:opacity-50
            "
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
          {/* Прокручиваемое содержимое */}
          <div
            className="
              min-h-0 flex-1
              space-y-3
              overflow-y-auto overscroll-contain
              px-4 py-4
              [scrollbar-width:thin]
            "
          >
            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <Field label="Username">
              <input
                type="text"
                value={form.username}
                onChange={(e) =>
                  setForm({ ...form, username: e.target.value })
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
                onChange={(e) =>
                  setForm({ ...form, email: e.target.value })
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
                onChange={(e) =>
                  setForm({ ...form, full_name: e.target.value })
                }
                className="w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                disabled={saving}
              />
            </Field>

            <Field label="Телефон">
              <input
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm({ ...form, phone: e.target.value })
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
              <p className="mb-2 text-xs font-medium text-(--text-muted)">
                Организации
              </p>

              {orgError && (
                <div className="mb-2 rounded-lg border border-red-500/20 bg-red-500/10 p-2 text-xs text-red-400">
                  {orgError}
                </div>
              )}

              {organizations.length > 0 ? (
                <ul className="mb-3 space-y-1">
                  {organizations.map((org) => (
                    <li
                      key={org.uuid}
                      className="flex items-center justify-between gap-2 rounded-lg border border-(--border) bg-(--bg-secondary) px-2 py-1.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-(--text-primary)">
                          {org.name}
                        </div>

                        <div className="text-xs text-(--text-muted)">
                          {org.role_in_company}
                          {org.is_primary && " · основная"}
                          {!org.is_active && " · неактивна"}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {!org.is_primary && (
                          <button
                            type="button"
                            onClick={() => makePrimary(org.uuid)}
                            disabled={orgBusy === org.uuid}
                            title="Сделать основной"
                            aria-label="Сделать основной"
                            className="rounded p-1.5 text-(--text-muted) hover:bg-(--accent-dim) hover:text-(--accent) disabled:opacity-50"
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            removeOrganization(org.uuid, org.name)
                          }
                          disabled={orgBusy === org.uuid}
                          title="Отвязать"
                          aria-label="Отвязать"
                          className="rounded p-1.5 text-(--text-muted) hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-3 text-xs text-(--text-muted)">
                  Нет привязанных организаций
                </p>
              )}

              {availableOrganizations.length > 0 ? (
                <div className="space-y-2">
                  <select
                    value={addingOrgUuid}
                    onChange={(e) => setAddingOrgUuid(e.target.value)}
                    disabled={orgBusy === "__add__"}
                    className="w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                  >
                    <option value="">— Выберите организацию —</option>

                    {availableOrganizations.map((o) => (
                      <option key={o.uuid} value={o.uuid}>
                        {o.name}
                        {o.inn ? ` (ИНН ${o.inn})` : ""}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={addingRole}
                      onChange={(e) => setAddingRole(e.target.value)}
                      placeholder="Роль (member)"
                      disabled={orgBusy === "__add__"}
                      className="min-w-0 flex-1 rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) focus:border-(--accent) focus:outline-none disabled:opacity-50"
                    />

                    <label className="flex shrink-0 items-center gap-1.5 text-xs text-(--text-secondary)">
                      <input
                        type="checkbox"
                        checked={addingPrimary}
                        onChange={(e) =>
                          setAddingPrimary(e.target.checked)
                        }
                        disabled={orgBusy === "__add__"}
                      />
                      Осн.
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={addOrganization}
                    disabled={!addingOrgUuid || orgBusy === "__add__"}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-(--accent-dim) px-3 py-2 text-sm text-(--accent) transition-colors hover:bg-(--accent) hover:text-(--bg-primary) disabled:opacity-50"
                  >
                    {orgBusy === "__add__" && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    Привязать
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
          <div
            className="
              flex shrink-0 justify-end gap-2
              border-t border-(--border)
              bg-(--bg-card)
              px-4 py-3
              pb-[calc(0.75rem+env(safe-area-inset-bottom))]
            "
          >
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
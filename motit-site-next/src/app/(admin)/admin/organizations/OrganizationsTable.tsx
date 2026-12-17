
"use client";

import { useMemo, useState, useTransition } from "react";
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

  // ===================================================
  // FILTERED ORGANIZATIONS
  // ===================================================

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
      setSortDir("asc");
    }
  };

  // ===================================================
  // DELETE ORGANIZATION
  // ===================================================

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

  // ===================================================
  // LABELS
  // ===================================================

  const getClientsLabel = (count: number) => {
    const lastTwo = count % 100;
    const last = count % 10;

    if (lastTwo >= 11 && lastTwo <= 14) return "клиентов";
    if (last === 1) return "клиент";
    if (last >= 2 && last <= 4) return "клиента";

    return "клиентов";
  };

  // ===================================================
  // ACTIONS
  // ===================================================

  const renderActions = (organization: Organization) => {
    const isBusy = busyUuid === organization.uuid;

    return (
      <div className="flex shrink-0 items-center gap-1">
        {isBusy && (
          <Loader2 className="h-4 w-4 animate-spin text-(--accent)" />
        )}

        {/* MEMBERS */}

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

        {/* EDIT */}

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

        {/* DELETE */}

        <button
          type="button"
          onClick={() => deleteOrg(organization.uuid, organization.name)}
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

  // ===================================================
  // EMPTY STATE
  // ===================================================

  const hasFilters = Boolean(query || statusFilter !== "all");

  // ===================================================
  // RENDER
  // ===================================================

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
              placeholder="Поиск по названию, ИНН, email, телефону или адресу..."
              className="
                h-11 w-full min-w-0
                rounded-xl border border-(--border)
                bg-(--bg-secondary)
                px-3 pl-10 text-sm
                text-(--text-primary)
                outline-none transition-colors
                placeholder:text-(--text-muted)
                focus:border-(--accent)
                focus:ring-2 focus:ring-(--accent)/15
              "
            />
          </label>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="
              h-11 w-full min-w-0
              rounded-xl border border-(--border)
              bg-(--bg-secondary)
              px-3 text-sm
              text-(--text-primary)
              outline-none transition-colors
              focus:border-(--accent)
              focus:ring-2 focus:ring-(--accent)/15
            "
            aria-label="Фильтр по статусу"
          >
            <option value="all">Все организации</option>
            <option value="active">Активные</option>
            <option value="inactive">Неактивные</option>
          </select>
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
              {/* HEADER */}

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

              {/* CONTACTS */}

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

              {/* FOOTER */}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-(--text-secondary)">
                    <Users className="h-3.5 w-3.5 text-(--text-muted)" />
                    {organization.clientsCount}{" "}
                    {getClientsLabel(organization.clientsCount)}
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
                    {/* ORGANIZATION */}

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

                    {/* INN */}

                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="text-sm text-(--text-secondary)">
                        {organization.inn || "—"}
                      </span>
                    </td>

                    {/* CONTACTS */}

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

                        {!organization.email && !organization.phone && (
                          <span className="text-xs text-(--text-muted)">
                            —
                          </span>
                        )}
                      </div>
                    </td>

                    {/* STATUS */}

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

                    {/* CLIENTS */}

                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-2 text-sm text-(--text-secondary)">
                        <Users className="h-4 w-4 text-(--text-muted)" />
                        {organization.clientsCount}
                      </span>
                    </td>

                    {/* TICKETS */}

                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-2 text-sm text-(--text-secondary)">
                        <FileText className="h-4 w-4 text-(--text-muted)" />
                        {organization.ticketsCount}
                      </span>
                    </td>

                    {/* ACTIONS */}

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

// =====================================================
// EMPTY ORGANIZATIONS
// =====================================================

function EmptyOrganizations({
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
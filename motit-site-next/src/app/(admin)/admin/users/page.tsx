
import Link from "next/link";
import { ArrowLeft, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/db/site-settings";
import type { AdminLanguageCode } from "@/lib/i18n";
import { UsersTable } from "./UsersTable";
import { CreateUserButton } from "./CreateUserButton";

async function getUsers() {
  const rows = await prisma.users.findMany({
    orderBy: { created_at: "desc" },
    take: 100,
    include: {
      users_role_lnk: { include: { roles: true } },
      avatar: true,
      client_organizations: {
        include: { organizations: true },
      },
    },
  });

  return rows.map((u) => {
    const role = u.users_role_lnk?.[0]?.roles ?? null;

    return {
      id: u.id,
      documentId: u.document_id ?? null,
      username: u.username ?? "",
      email: u.email ?? "",
      full_name: u.full_name ?? null,
      phone: u.phone ?? null,
      blocked: u.blocked ?? false,
      confirmed: u.confirmed ?? false,
      createdAt: u.created_at?.toISOString() ?? new Date().toISOString(),
      avatar: u.avatar
        ? {
            id: u.avatar.id,
            url: u.avatar.url ?? null,
            name: u.avatar.name ?? null,
          }
        : u.avatar_url
          ? { id: 0, url: u.avatar_url, name: null }
          : null,
      role: role
        ? { id: role.id, name: role.name ?? "", type: role.type ?? "" }
        : null,
      organizations:
        u.client_organizations?.map((co) => ({
          uuid: co.organizations.uuid,
          name: co.organizations.name,
          inn: co.organizations.inn ?? null,
          role_in_company: co.role_in_company ?? "member",
          is_primary: co.is_primary ?? false,
          is_active: co.organizations.is_active ?? true,
        })) ?? [],
    };
  });
}

async function getRoles() {
  const rows = await prisma.roles.findMany({
    orderBy: { name: "asc" },
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name ?? "",
    type: r.type ?? "",
    description: r.description ?? null,
  }));
}

async function getAllOrganizations() {
  const rows = await prisma.organizations.findMany({
    where: { is_active: true },
    orderBy: { name: "asc" },
    take: 500,
  });

  return rows.map((o) => ({
    uuid: o.uuid,
    name: o.name,
    inn: o.inn ?? null,
  }));
}

export default async function UsersPage() {
  const [users, roles, allOrganizations] = await Promise.all([
    getUsers(),
    getRoles(),
    getAllOrganizations(),
  ]);

  const settings = await getSiteSettings();
  const tz = settings?.timezone ?? "Europe/Minsk";
  const locale = (settings?.adminLocale ?? "ru") as AdminLanguageCode;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg-primary)">
      <header className="z-10 shrink-0 border-b border-(--border) bg-(--bg-card)">
        <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center px-3 py-2 sm:min-h-20 sm:px-6 sm:py-0">
          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                href="/admin"
                className="shrink-0 rounded-lg p-2 text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                aria-label="Назад"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>

              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim) sm:h-11 sm:w-11">
                <Users className="h-5 w-5 text-(--accent) sm:h-6 sm:w-6" />
              </div>

              <div className="min-w-0">
                <h1 className="truncate text-sm font-bold text-(--text-primary) sm:text-xl">
                  Пользователи
                </h1>
                <p className="truncate text-[10px] text-(--text-secondary) sm:text-sm">
                  {users.length} пользователей
                </p>
              </div>
            </div>

            <div className="shrink-0">
              <CreateUserButton roles={roles} />
            </div>
          </div>
        </div>
      </header>

      <main
        className="
          min-h-0 flex-1
          overflow-x-hidden overflow-y-auto
          overscroll-y-contain
          touch-pan-y
          px-3 py-4
          sm:px-6 sm:py-6
          lg:py-8
          [-webkit-overflow-scrolling:touch]
        "
      >
        <div className="mx-auto w-full max-w-6xl min-w-0">
          <UsersTable
            users={users}
            roles={roles}
            allOrganizations={allOrganizations}
            timezone={tz}
            locale={locale}
          />
        </div>
      </main>
    </div>
  );
}
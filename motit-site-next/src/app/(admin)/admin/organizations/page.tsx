
import { prisma } from "@/lib/prisma";
import { OrganizationsTable } from "./OrganizationsTable";
import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";
import { CreateOrganizationButton } from "./CreateOrganizationButton";

export const dynamic = "force-dynamic";

async function getOrganizations() {
  const rows = await prisma.organizations.findMany({
    orderBy: { name: "asc" },
    take: 200,
    include: {
      _count: { select: { client_organizations: true, tickets: true } },
    },
  });

  return rows.map((o) => ({
    uuid: o.uuid,
    name: o.name,
    inn: o.inn ?? null,
    email: o.email ?? null,
    phone: o.phone ?? null,
    address: o.address ?? null,
    is_active: o.is_active ?? true,
    clientsCount: o._count.client_organizations,
    ticketsCount: o._count.tickets,
  }));
}

export default async function OrganizationsPage() {
  const organizations = await getOrganizations();

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-(--bg-primary)">
      <header className="shrink-0 bg-(--bg-card) border-b border-(--border)">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">
          <div className="min-h-[76px] sm:min-h-[88px] flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/admin"
                aria-label="Назад"
                className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center rounded-xl text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-secondary) transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>

              <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl bg-(--accent-dim) flex items-center justify-center">
                <Building2 className="w-5 h-5 sm:w-6 sm:h-6 text-(--accent)" />
              </div>

              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-bold text-(--text-primary) truncate">
                  Организации
                </h1>
                <p className="text-xs sm:text-sm text-(--text-secondary) mt-0.5">
                  Управление организациями
                </p>
              </div>
            </div>

            <CreateOrganizationButton />
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          <OrganizationsTable organizations={organizations} />
        </div>
      </main>
    </div>
  );
}
import { prisma } from "@/lib/prisma";
import { OrganizationsTable } from "./OrganizationsTable";
import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";
import { CreateOrganizationButton } from "./CreateOrganizationButton";
import { OrganizationsPagination } from "./OrganizationsPagination";

export const dynamic = "force-dynamic";

const ORGANIZATIONS_PER_PAGE = 20;

async function getOrganizations() {
    const rows = await prisma.organizations.findMany({
        orderBy: { name: "asc" },
        take: 1000,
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

export default async function OrganizationsPage({
    searchParams,
}: {
    searchParams: Promise<{ page?: string }>;
}) {
    const params = (await searchParams) || {};
    const requestedPage = Number.parseInt(params.page || "1", 10);

    const organizations = await getOrganizations();

    const totalCount = organizations.length;
    const totalPages = Math.max(
        1,
        Math.ceil(totalCount / ORGANIZATIONS_PER_PAGE),
    );
    const currentPage = Math.min(
        Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
        totalPages,
    );
    const startIndex = (currentPage - 1) * ORGANIZATIONS_PER_PAGE;
    const endIndex = Math.min(startIndex + ORGANIZATIONS_PER_PAGE, totalCount);
    const paginatedOrganizations = organizations.slice(startIndex, endIndex);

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
                    <OrganizationsTable
                        organizations={paginatedOrganizations}
                    />

                    {totalCount > 0 && (
                        <div className="mt-6 border-t border-(--border) pt-5 sm:pt-6">
                            <div className="mb-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
                                <p className="text-center text-xs text-(--text-muted) sm:text-left sm:text-sm">
                                    Показаны{" "}
                                    <span className="font-semibold text-(--text-primary) tabular-nums">
                                        {startIndex + 1}–{endIndex}
                                    </span>
                                    <span> из </span>
                                    <span className="font-semibold text-(--text-primary) tabular-nums">
                                        {totalCount}
                                    </span>
                                    <span>
                                        {" "}
                                        {totalCount === 1
                                            ? "организации"
                                            : totalCount >= 2 && totalCount <= 4
                                              ? "организаций"
                                              : "организаций"}
                                    </span>
                                </p>

                                {totalPages > 1 && (
                                    <p className="text-xs text-(--text-muted) sm:text-sm">
                                        Страница{" "}
                                        <span className="font-semibold text-(--text-primary) tabular-nums">
                                            {currentPage}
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
                                    <OrganizationsPagination
                                        currentPage={currentPage}
                                        totalPages={totalPages}
                                        totalItems={totalCount}
                                        itemsPerPage={ORGANIZATIONS_PER_PAGE}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

// src/app/(admin)/admin/tickets/page.tsx
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import {
    listTickets,
    listStatuses,
    listPriorities,
    clientLabel,
    clientOrganization,
    getSegmentCounts,
} from "@/lib/db/tickets";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/helpdesk/StatusBadge";
import { PriorityBadge } from "@/components/helpdesk/PriorityBadge";
import { TicketFilters } from "@/components/helpdesk/TicketFilters";
import { TicketPagination } from "@/components/helpdesk/TicketPagination";
import {
    getLastStatusChangesBatch,
    getStatusHistoryBatch,
} from "@/lib/db/ticket-status-history";
import { LastStatusChangeBlock } from "@/components/helpdesk/LastStatusChange";
import {
    AlertCircle,
    ArrowUpRight,
    Building2,
    CalendarClock,
    Clock3,
    Globe,
    Inbox,
    Mail,
    MessageCircle,
    Phone,
    Plus,
    User2,
    Users,
} from "lucide-react";
import { getServerTimestamp } from "@/lib/server-time";

export const dynamic = "force-dynamic";

type SearchParamValue = string | string[] | undefined;

type TicketSegment = "all" | "clients" | "site" | "internal";

const SEGMENTS = [
    {
        value: "all",
        label: "Все обращения",
        icon: Inbox,
    },
    {
        value: "clients",
        label: "Клиентские",
        icon: Users,
    },
    {
        value: "site",
        label: "С сайта",
        icon: Globe,
    },
    {
        value: "internal",
        label: "Внутренние",
        icon: Building2,
    },
] as const;

function getFirst(value: SearchParamValue): string | undefined {
    return Array.isArray(value) ? value[0] : value;
}

function getValues(value: SearchParamValue): string[] {
    if (value === undefined) return [];

    return (Array.isArray(value) ? value : [value])
        .map((item) => item.trim())
        .filter(Boolean);
}

function isTicketSegment(value: string | undefined): value is TicketSegment {
    return (
        value === "all" ||
        value === "clients" ||
        value === "site" ||
        value === "internal"
    );
}

function buildSegmentHref(
    segment: TicketSegment,
    searchParams: Record<string, SearchParamValue>,
) {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(searchParams)) {
        if (key === "page" || key === "segment" || value === undefined) {
            continue;
        }

        const values = Array.isArray(value) ? value : [value];

        for (const item of values) {
            if (item) params.append(key, item);
        }
    }

    if (segment !== "all") {
        params.set("segment", segment);
    }

    const query = params.toString();

    return `/admin/tickets${query ? `?${query}` : ""}`;
}

function formatDate(value: Date | string | null | undefined) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function formatShortDate(value: Date | string | null | undefined) {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return null;

    return date.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getCreatorLabel(ticket: {
    created_by?: {
        full_name: string | null;
        username: string | null;
        uuid: string;
    } | null;
    client_uuid: string | null;
    contact_email: string | null;
    contact_name: string | null;
}) {
    const isSelfCreated =
        ticket.created_by?.uuid != null &&
        ticket.created_by.uuid === ticket.client_uuid;

    if (isSelfCreated) return "Клиент";

    if (ticket.created_by) {
        return (
            ticket.created_by.full_name ||
            ticket.created_by.username ||
            "Сотрудник"
        );
    }

    if (ticket.contact_email || ticket.contact_name) {
        return "Форма на сайте";
    }

    return "Не указан";
}

export default async function AdminTicketsPage({
    searchParams,
}: {
    searchParams: Promise<Record<string, SearchParamValue>>;
}) {
    const user = await getCurrentUser();

    if (!user) return null;

    const params = await searchParams;

    const requestedPage = Number.parseInt(getFirst(params.page) ?? "1", 10);
    const page =
        Number.isSafeInteger(requestedPage) && requestedPage > 0
            ? requestedPage
            : 1;

    const requestedSegment = getFirst(params.segment);
    const segment: TicketSegment = isTicketSegment(requestedSegment)
        ? requestedSegment
        : "all";

    const requestedSort = getFirst(params.sort);
    const sort =
        requestedSort === "created" ||
        requestedSort === "updated" ||
        requestedSort === "priority" ||
        requestedSort === "deadline"
            ? requestedSort
            : "updated";

    const requestedDir = getFirst(params.dir);
    const dir = requestedDir === "asc" ? "asc" : "desc";

    const statusValues = getValues(params.status);
    const priorityValues = getValues(params.priority);
    const categoryValues = getValues(params.category);

    const assigneeValues = getValues(params.assigneeId)
        .map((value) => {
            if (value === "me" || value === "unassigned") {
                return value;
            }

            const id = Number(value);

            return Number.isSafeInteger(id) && id > 0 ? id : null;
        })
        .filter(
            (value): value is number | "me" | "unassigned" =>
                value !== null,
        );

    const search = getFirst(params.search)?.trim() || undefined;
    const categorySlug = getFirst(params.categorySlug);

    const [
        statuses,
        priorities,
        categories,
        agents,
        segmentCounts,
        result,
    ] = await Promise.all([
        listStatuses(),

        listPriorities(),

        prisma.ticket_categories.findMany({
            where: { is_active: true },
            select: {
                uuid: true,
                name: true,
                icon: true,
            },
            orderBy: { sort_order: "asc" },
        }),

        prisma.users.findMany({
            where: {
                users_role_lnk: {
                    some: {
                        roles: {
                            name: { in: ["admin", "worker"] },
                        },
                    },
                },
                blocked: false,
            },
            select: {
                id: true,
                username: true,
                full_name: true,
            },
            orderBy: { full_name: "asc" },
        }),

        getSegmentCounts(user),

        listTickets({
            user,
            statusCode: statusValues.length ? statusValues : undefined,
            priorityCode: priorityValues.length
                ? priorityValues
                : undefined,
            categoryUuid: categoryValues.length
                ? categoryValues
                : undefined,
            categorySlug: categoryValues.length
                ? undefined
                : categorySlug,
            segment,
            assigneeId: assigneeValues.length
                ? assigneeValues
                : undefined,
            search,
            sort,
            dir,
            page,
            pageSize: 10,
        }),
    ]);

    const { items, total } = result;

    const [lastChanges, histories] = await Promise.all([
        getLastStatusChangesBatch(items.map((ticket) => ticket.uuid)),
        getStatusHistoryBatch(items.map((ticket) => ticket.uuid)),
    ]);

    const segmentCountMap = {
        all: segmentCounts.all,
        clients: segmentCounts.clients,
        site: segmentCounts.site,
        internal: segmentCounts.internal,
    };

    const now = getServerTimestamp();

    const overdueCount = items.filter((ticket) => {
        if (!ticket.deadline_at || ticket.statuses?.is_final) {
            return false;
        }

        return new Date(ticket.deadline_at).getTime() < now;
    }).length;

    return (
        <div className="flex-1 min-h-0 overflow-y-auto bg-(--bg-primary)">
            <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 xl:px-8">
                {/* Заголовок */}
                <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0">
                        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-(--text-muted)">
                            <span>Рабочее пространство</span>
                            <span className="text-(--border)">/</span>
                            <span className="text-(--accent)">
                                Поддержка
                            </span>
                        </div>

                        <h1 className="text-2xl font-bold tracking-tight text-(--text-primary) sm:text-3xl">
                            Обращения
                        </h1>

                        <p className="mt-1.5 text-sm text-(--text-secondary)">
                            Управление обращениями клиентов и внутренними
                            запросами
                        </p>
                    </div>

                    <Link
                        href="/admin/tickets/new"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-(--accent) px-4 py-2.5 text-sm font-semibold text-(--bg-primary) shadow-sm transition-all hover:bg-(--accent-hover) hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--accent) focus-visible:ring-offset-2 focus-visible:ring-offset-(--bg-primary) sm:w-auto"
                    >
                        <Plus size={17} />
                        Создать обращение
                    </Link>
                </header>

                {/* Сводка */}
                <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <div className="rounded-2xl border border-(--border) bg-(--bg-card) p-4 shadow-sm">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-sm text-(--text-secondary)">
                                <div className="flex size-9 items-center justify-center rounded-xl bg-(--accent-dim) text-(--accent)">
                                    <Inbox size={18} />
                                </div>
                                Всего в выборке
                            </div>
                            <span className="text-xs text-(--text-muted)">
                                Текущие фильтры
                            </span>
                        </div>

                        <div className="mt-3 flex items-end gap-2">
                            <span className="text-3xl font-bold tabular-nums tracking-tight text-(--text-primary)">
                                {total.toLocaleString("ru-RU")}
                            </span>
                            <span className="mb-1 text-xs text-(--text-muted)">
                                обращений
                            </span>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-(--border) bg-(--bg-card) p-4 shadow-sm">
                        <div className="flex items-center gap-2 text-sm text-(--text-secondary)">
                            <div className="flex size-9 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
                                <AlertCircle size={18} />
                            </div>
                            Просрочено на странице
                        </div>

                        <div className="mt-3 flex items-end gap-2">
                            <span className="text-3xl font-bold tabular-nums tracking-tight text-(--text-primary)">
                                {overdueCount}
                            </span>
                            <span className="mb-1 text-xs text-(--text-muted)">
                                из {items.length} показанных
                            </span>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-(--border) bg-(--bg-card) p-4 shadow-sm sm:col-span-2 xl:col-span-1">
                        <div className="flex items-center gap-2 text-sm text-(--text-secondary)">
                            <div className="flex size-9 items-center justify-center rounded-xl bg-(--bg-secondary) text-(--text-secondary)">
                                <CalendarClock size={18} />
                            </div>
                            Текущий раздел
                        </div>

                        <div className="mt-3 truncate text-lg font-semibold text-(--text-primary)">
                            {SEGMENTS.find((item) => item.value === segment)?.label}
                        </div>
                        <p className="mt-0.5 text-xs text-(--text-muted)">
                            {segmentCountMap[segment].toLocaleString("ru-RU")}{" "}
                            обращений в сегменте
                        </p>
                    </div>
                </section>

                {/* Сегменты */}
                <section className="mb-5 rounded-2xl border border-(--border) bg-(--bg-card) p-2 shadow-sm">
                    <nav
                        aria-label="Сегменты обращений"
                        className="flex gap-1.5 overflow-x-auto"
                    >
                        {SEGMENTS.map((item) => {
                            const Icon = item.icon;
                            const active = segment === item.value;
                            const count = segmentCountMap[item.value];

                            return (
                                <Link
                                    key={item.value}
                                    href={buildSegmentHref(
                                        item.value,
                                        params,
                                    )}
                                    aria-current={active ? "page" : undefined}
                                    className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all sm:px-4 ${
                                        active
                                            ? "bg-(--accent-dim) text-(--accent) shadow-sm"
                                            : "text-(--text-secondary) hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                                    }`}
                                >
                                    <Icon size={16} />
                                    <span>{item.label}</span>
                                    <span
                                        className={`rounded-md px-1.5 py-0.5 text-[11px] tabular-nums ${
                                            active
                                                ? "bg-(--accent)/10 text-(--accent)"
                                                : "bg-(--bg-secondary) text-(--text-muted)"
                                        }`}
                                    >
                                        {count.toLocaleString("ru-RU")}
                                    </span>
                                </Link>
                            );
                        })}
                    </nav>
                </section>

                {/* Фильтры */}
                <section className="mb-5 rounded-2xl border border-(--border) bg-(--bg-card) p-3 shadow-sm sm:p-4">
                    <div className="mb-3 flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-(--bg-secondary) text-(--text-secondary)">
                            <MessageCircle size={16} />
                        </div>

                        <div>
                            <h2 className="text-sm font-semibold text-(--text-primary)">
                                Поиск и фильтрация
                            </h2>
                            <p className="text-xs text-(--text-muted)">
                                Уточните выборку по параметрам обращения
                            </p>
                        </div>
                    </div>

                    <TicketFilters
                        basePath="/admin/tickets"
                        statuses={statuses.map((status) => ({
                            value: status.code ?? "",
                            label: status.name,
                        }))}
                        priorities={priorities.map((priority) => ({
                            value: priority.code ?? "",
                            label: priority.name,
                        }))}
                        categories={categories.map((category) => ({
                            value: category.uuid,
                            label: `${category.icon ?? ""} ${category.name}`.trim(),
                        }))}
                        agents={agents.map((agent) => ({
                            value: String(agent.id),
                            label:
                                agent.full_name ||
                                agent.username ||
                                "Без имени",
                        }))}
                    />
                </section>

                {/* Результаты */}
                <section>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-semibold text-(--text-primary)">
                                Список обращений
                            </h2>
                            <p className="mt-0.5 text-xs text-(--text-muted)">
                                {items.length > 0
                                    ? `Показано ${items.length} из ${total}`
                                    : "По заданным условиям ничего не найдено"}
                            </p>
                        </div>

                        {search && (
                            <div className="max-w-full truncate rounded-lg border border-(--border) bg-(--bg-card) px-3 py-1.5 text-xs text-(--text-secondary)">
                                Поиск:{" "}
                                <span className="font-medium text-(--text-primary)">
                                    {search}
                                </span>
                            </div>
                        )}
                    </div>

                    {items.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-(--border) bg-(--bg-card) px-5 py-14 text-center shadow-sm">
                            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-(--bg-secondary) text-(--text-muted)">
                                <Inbox size={25} />
                            </div>

                            <h3 className="mt-4 text-base font-semibold text-(--text-primary)">
                                Обращения не найдены
                            </h3>

                            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-(--text-muted)">
                                Попробуйте изменить поисковый запрос или
                                сбросить часть фильтров.
                            </p>

                            <Link
                                href="/admin/tickets"
                                className="mt-5 inline-flex items-center gap-2 rounded-xl border border-(--border) bg-(--bg-card) px-4 py-2 text-sm font-medium text-(--text-primary) transition-colors hover:border-(--accent) hover:text-(--accent)"
                            >
                                Сбросить фильтры
                            </Link>
                        </div>
                    ) : (
                        <ul className="space-y-3">
                            {items.map((ticket) => {
                                const isOverdue =
                                    !!ticket.deadline_at &&
                                    new Date(ticket.deadline_at).getTime() < now &&
                                    !ticket.statuses?.is_final;

                                const hasClient = !!ticket.client;

                                const clientText = hasClient
                                    ? clientLabel(ticket.client)
                                    : ticket.contact_name ||
                                      ticket.contact_email ||
                                      "Анонимный отправитель";

                                const organizationText = clientOrganization(
                                    ticket.client,
                                    ticket.organization,
                                );

                                const isSiteRequest =
                                    !hasClient &&
                                    (!!ticket.contact_email ||
                                        !!ticket.contact_name);

                                const creatorLabel =
                                    getCreatorLabel(ticket);

                                const assigneeLabel = ticket.assignee
                                    ? ticket.assignee.full_name ||
                                      ticket.assignee.username ||
                                      "Сотрудник"
                                    : "Не назначен";

                                const deadlineText = formatShortDate(
                                    ticket.deadline_at,
                                );

                                const commentsCount =
                                    ticket._count?.ticket_comments ?? 0;

                                return (
                                    <li key={ticket.uuid}>
                                        <article
                                            className={`overflow-hidden rounded-2xl border bg-(--bg-card) shadow-sm transition-all duration-200 hover:-translate-y-px hover:shadow-md ${
                                                isOverdue
                                                    ? "border-red-500/40 hover:border-red-500/70"
                                                    : "border-(--border) hover:border-(--accent)/50"
                                            }`}
                                        >
                                            <div className="flex flex-col gap-3 p-4 sm:p-5">
                                                {/* Основная ссылка */}
                                                <Link
                                                    href={`/admin/tickets/${ticket.uuid}`}
                                                    className="group block min-w-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-(--accent)"
                                                    aria-label={`Открыть обращение: ${ticket.title}`}
                                                >
                                                    {/* Верхняя строка */}
                                                    <div className="mb-2 flex flex-wrap items-center gap-2">
                                                        {ticket.ticket_category && (
                                                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-(--bg-secondary) px-2 py-1 text-[11px] font-medium text-(--text-secondary)">
                                                                {ticket.ticket_category.icon && (
                                                                    <span>
                                                                        {ticket.ticket_category.icon}
                                                                    </span>
                                                                )}
                                                                {
                                                                    ticket
                                                                        .ticket_category
                                                                        .name
                                                                }
                                                            </span>
                                                        )}

                                                        {isSiteRequest && (
                                                            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-500">
                                                                <Globe size={12} />
                                                                С сайта
                                                            </span>
                                                        )}

                                                        {isOverdue && (
                                                            <span className="inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-500">
                                                                <AlertCircle size={12} />
                                                                Просрочено
                                                            </span>
                                                        )}

                                                        <span className="ml-auto hidden items-center gap-1 text-xs text-(--text-muted) transition-colors group-hover:text-(--accent) sm:inline-flex">
                                                            Открыть
                                                            <ArrowUpRight
                                                                size={14}
                                                            />
                                                        </span>
                                                    </div>

                                                    {/* Название и бейджи */}
                                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                        <div className="min-w-0 flex-1">
                                                            <h3 className="break-words text-base font-semibold leading-snug text-(--text-primary) transition-colors group-hover:text-(--accent) sm:text-[17px]">
                                                                {ticket.title ||
                                                                    "Без названия"}
                                                            </h3>

                                                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-(--text-muted)">
                                                                <span className="inline-flex items-center gap-1.5">
                                                                    <Clock3
                                                                        size={13}
                                                                    />
                                                                    Создано:{" "}
                                                                    {formatDate(
                                                                        ticket.created_at,
                                                                    )}
                                                                </span>

                                                                <span className="inline-flex items-center gap-1.5">
                                                                    <User2
                                                                        size={13}
                                                                    />
                                                                    Автор:{" "}
                                                                    <span className="font-medium text-(--text-secondary)">
                                                                        {
                                                                            creatorLabel
                                                                        }
                                                                    </span>
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                                                            <StatusBadge
                                                                code={
                                                                    ticket
                                                                        .statuses
                                                                        ?.code
                                                                }
                                                            />
                                                            <PriorityBadge
                                                                code={
                                                                    ticket
                                                                        .priorities
                                                                        ?.code
                                                                }
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Метаданные */}
                                                    <div className="mt-4 grid grid-cols-1 gap-3 border-t border-(--border) pt-3 sm:grid-cols-2 xl:grid-cols-3">
                                                        <div className="min-w-0">
                                                            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-(--text-muted)">
                                                                <User2 size={12} />
                                                                Клиент
                                                            </div>

                                                            <div className="truncate text-sm font-medium text-(--text-primary)">
                                                                {clientText}
                                                            </div>

                                                            {isSiteRequest &&
                                                                ticket.contact_email && (
                                                                    <div className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-(--text-muted)">
                                                                        <Mail
                                                                            size={
                                                                                12
                                                                            }
                                                                            className="shrink-0"
                                                                        />
                                                                        <span className="truncate">
                                                                            {
                                                                                ticket.contact_email
                                                                            }
                                                                        </span>
                                                                    </div>
                                                                )}

                                                            {isSiteRequest &&
                                                                ticket.contact_phone && (
                                                                    <div className="mt-1 flex items-center gap-1.5 text-xs text-(--text-muted)">
                                                                        <Phone
                                                                            size={
                                                                                12
                                                                            }
                                                                            className="shrink-0"
                                                                        />
                                                                        <span>
                                                                            {
                                                                                ticket.contact_phone
                                                                            }
                                                                        </span>
                                                                    </div>
                                                                )}
                                                        </div>

                                                        <div className="min-w-0">
                                                            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-(--text-muted)">
                                                                <Building2
                                                                    size={12}
                                                                />
                                                                Организация
                                                            </div>

                                                            <div className="truncate text-sm text-(--text-primary)">
                                                                {organizationText ||
                                                                    "Не указана"}
                                                            </div>
                                                        </div>

                                                        <div className="min-w-0">
                                                            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-(--text-muted)">
                                                                <Users
                                                                    size={12}
                                                                />
                                                                Исполнитель
                                                            </div>

                                                            <div
                                                                className={`truncate text-sm font-medium ${
                                                                    ticket.assignee
                                                                        ? "text-(--text-primary)"
                                                                        : "text-(--text-muted)"
                                                                }`}
                                                            >
                                                                {assigneeLabel}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </Link>

                                                {/* Нижняя служебная строка */}
                                                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--border) pt-3">
                                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-(--text-muted)">
                                                        {deadlineText && (
                                                            <span
                                                                className={`inline-flex items-center gap-1.5 ${
                                                                    isOverdue
                                                                        ? "font-semibold text-red-500"
                                                                        : ""
                                                                }`}
                                                            >
                                                                <CalendarClock
                                                                    size={13}
                                                                />
                                                                Срок:{" "}
                                                                {deadlineText}
                                                            </span>
                                                        )}

                                                        <span className="inline-flex items-center gap-1.5">
                                                            <MessageCircle
                                                                size={13}
                                                            />
                                                            Комментарии:{" "}
                                                            {commentsCount}
                                                        </span>
                                                    </div>

                                                    {lastChanges.get(
                                                        ticket.uuid,
                                                    ) && (
                                                        <div className="min-w-0 max-w-full">
                                                            <LastStatusChangeBlock
                                                                change={
                                                                    lastChanges.get(
                                                                        ticket.uuid,
                                                                    ) ?? null
                                                                }
                                                                history={histories.get(
                                                                    ticket.uuid,
                                                                )}
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </article>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <TicketPagination
                    page={page}
                    totalPages={result.totalPages}
                    total={result.total}
                    pageSize={10}
                />
            </div>
        </div>
    );
}

// src/app/(cabinet)/cabinet/tickets/page.tsx
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/helpdesk/StatusBadge";
import { PriorityBadge } from "@/components/helpdesk/PriorityBadge";
import {
    getLastStatusChangesBatchForClient,
    getStatusHistoryBatchForClient,
} from "@/lib/db/ticket-status-history";
import { LastStatusChangeBlock } from "@/components/helpdesk/LastStatusChange";
import {
    Plus,
    MessageSquare,
    Clock3,
    ArrowUpRight,
    Inbox,
    Ticket,
    CheckCircle2,
    CircleDot,
    CalendarDays,
    Tag,
} from "lucide-react";

export const dynamic = "force-dynamic";

type CreatorInfo = {
    id: number;
    uuid: string;
    username: string | null;
    full_name: string | null;
};

async function attachCreators<T extends { created_by_id: number | null }>(
    tickets: T[],
): Promise<(T & { created_by: CreatorInfo | null })[]> {
    const ids = [
        ...new Set(tickets.map((ticket) => ticket.created_by_id).filter(Boolean)),
    ] as number[];

    if (ids.length === 0) {
        return tickets.map((ticket) => ({ ...ticket, created_by: null }));
    }

    const creators = await prisma.users.findMany({
        where: { id: { in: ids } },
        select: {
            id: true,
            uuid: true,
            username: true,
            full_name: true,
        },
    });

    const byId = new Map(creators.map((creator) => [creator.id, creator]));

    return tickets.map((ticket) => ({
        ...ticket,
        created_by: ticket.created_by_id
            ? (byId.get(ticket.created_by_id) ?? null)
            : null,
    }));
}

function pluralize(
    count: number,
    one: string,
    few: string,
    many: string,
): string {
    const mod10 = count % 10;
    const mod100 = count % 100;

    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return few;
    }

    return many;
}

function formatDate(value: Date | string | null | undefined): string {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "short",
        year: date.getFullYear() !== new Date().getFullYear()
            ? "numeric"
            : undefined,
    });
}

function formatDateTime(value: Date | string | null | undefined): string {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("ru-RU", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default async function TicketsPage() {
    const user = await getCurrentUser();
    if (!user) return null;

    const ticketsRaw = await prisma.tickets.findMany({
        where: { client_uuid: user.uuid },
        include: {
            statuses: true,
            priorities: true,
            ticket_category: true,
            client: {
                select: {
                    uuid: true,
                    full_name: true,
                    username: true,
                },
            },
            _count: {
                select: { ticket_comments: true },
            },
        },
        orderBy: { updated_at: "desc" },
    });

    const tickets = await attachCreators(ticketsRaw);

    const [lastChanges, histories] = await Promise.all([
        getLastStatusChangesBatchForClient(tickets.map((ticket) => ticket.uuid)),
        getStatusHistoryBatchForClient(tickets.map((ticket) => ticket.uuid)),
    ]);

    const activeCount = tickets.filter(
        (ticket) => !ticket.statuses?.is_final,
    ).length;
    const completedCount = tickets.length - activeCount;

    return (
        <div className="flex-1 min-h-0 overflow-y-auto bg-(--bg-primary)">
            <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
                {/* Заголовок страницы */}
                <header className="mb-7 sm:mb-8">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                        <div className="min-w-0">
                            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-(--accent)">
                                <Ticket size={14} />
                                Центр поддержки
                            </div>

                            <h1 className="text-2xl font-bold tracking-tight text-(--text-primary) sm:text-3xl">
                                Мои обращения
                            </h1>

                            <p className="mt-2 max-w-xl text-sm leading-relaxed text-(--text-muted)">
                                Здесь собраны ваши обращения и ответы службы
                                поддержки. Вы можете открыть любое из них,
                                чтобы продолжить переписку.
                            </p>
                        </div>

                        <Link
                            href="/cabinet/tickets/new"
                            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-(--accent) px-5 py-3 text-sm font-semibold text-(--bg-primary) shadow-sm shadow-(--accent-dim) transition-all hover:bg-(--accent-hover) active:scale-[0.98] sm:w-auto"
                        >
                            <Plus size={17} />
                            Новое обращение
                        </Link>
                    </div>
                </header>

                {/* Сводка */}
                {tickets.length > 0 && (
                    <section
                        aria-label="Сводка по обращениям"
                        className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-3"
                    >
                        <SummaryCard
                            icon={<Ticket size={18} />}
                            label="Всего обращений"
                            value={tickets.length}
                            description={pluralize(
                                tickets.length,
                                "обращение",
                                "обращения",
                                "обращений",
                            )}
                            accent="default"
                        />

                        <SummaryCard
                            icon={<CircleDot size={18} />}
                            label="В работе"
                            value={activeCount}
                            description="Ожидают решения"
                            accent="accent"
                        />

                        <SummaryCard
                            icon={<CheckCircle2 size={18} />}
                            label="Завершено"
                            value={completedCount}
                            description="Закрытые обращения"
                            accent="success"
                        />
                    </section>
                )}

                {/* Список */}
                {tickets.length === 0 ? (
                    <section className="relative overflow-hidden rounded-3xl border border-dashed border-(--border) bg-(--bg-card) px-5 py-14 text-center sm:px-8 sm:py-20">
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-(--accent-dim) to-transparent opacity-60" />

                        <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-(--border) bg-(--bg-secondary) text-(--accent) shadow-sm">
                            <Inbox size={28} />
                        </div>

                        <h2 className="relative mt-5 text-lg font-semibold text-(--text-primary)">
                            Пока нет обращений
                        </h2>

                        <p className="relative mx-auto mt-2 max-w-sm text-sm leading-relaxed text-(--text-muted)">
                            Если у вас возник вопрос или проблема, создайте
                            обращение. Служба поддержки сможет ответить вам
                            прямо здесь.
                        </p>

                        <Link
                            href="/cabinet/tickets/new"
                            className="relative mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-(--accent) px-5 py-3 text-sm font-semibold text-(--bg-primary) transition-colors hover:bg-(--accent-hover)"
                        >
                            <Plus size={16} />
                            Создать первое обращение
                        </Link>
                    </section>
                ) : (
                    <section aria-label="Список обращений">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                            <h2 className="text-sm font-semibold text-(--text-primary)">
                                Все обращения
                            </h2>
                            <span className="text-xs text-(--text-muted)">
                                Сначала обновлённые
                            </span>
                        </div>

                        <ul className="space-y-3">
                            {tickets.map((ticket) => {
                                const isSelfCreated =
                                    ticket.created_by?.uuid === ticket.client_uuid;

                                const creatorLabel = isSelfCreated
                                    ? "Вы"
                                    : ticket.created_by?.full_name ||
                                      ticket.created_by?.username ||
                                      "—";

                                const commentCount =
                                    ticket._count.ticket_comments;

                                return (
                                    <li key={ticket.uuid}>
                                        <article className="group relative overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) transition-all duration-200 hover:border-(--accent)/40 hover:shadow-lg hover:shadow-black/[0.04] dark:hover:shadow-black/20">
                                            {/* Индикатор статуса */}
                                            <div
                                                aria-hidden="true"
                                                className="absolute inset-y-0 left-0 w-1"
                                                style={{
                                                    backgroundColor:
                                                        ticket.statuses?.color ??
                                                        "var(--border)",
                                                }}
                                            />

                                            <div className="p-4 pl-5 sm:p-5 sm:pl-6">
                                                {/* Верхняя строка */}
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                        <StatusBadge
                                                            code={ticket.statuses?.code}
                                                        />
                                                        <PriorityBadge
                                                            code={ticket.priorities?.code}
                                                        />
                                                    </div>

                                                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-(--text-muted)">
                                                        <Clock3 size={13} />
                                                        Обновлено{" "}
                                                        {formatDateTime(
                                                            ticket.updated_at,
                                                        )}
                                                    </span>
                                                </div>

                                                {/* Заголовок и описание */}
                                                <Link
                                                    href={`/cabinet/tickets/${ticket.uuid}`}
                                                    className="mt-3 block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-(--accent) focus-visible:ring-offset-4 focus-visible:ring-offset-(--bg-card)"
                                                >
                                                    <h3 className="text-base font-semibold leading-snug text-(--text-primary) transition-colors group-hover:text-(--accent) sm:text-lg">
                                                        {ticket.title}
                                                    </h3>

                                                    {ticket.description && (
                                                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-(--text-secondary)">
                                                            {ticket.description}
                                                        </p>
                                                    )}
                                                </Link>

                                                {/* Метаданные */}
                                                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-(--text-muted)">
                                                    {ticket.ticket_category?.name && (
                                                        <span className="inline-flex min-w-0 items-center gap-1.5">
                                                            <Tag
                                                                size={13}
                                                                className="shrink-0"
                                                            />
                                                            <span className="truncate">
                                                                {ticket.ticket_category.name}
                                                            </span>
                                                        </span>
                                                    )}

                                                    <span className="inline-flex items-center gap-1.5">
                                                        <CalendarDays size={13} />
                                                        Создано{" "}
                                                        {formatDate(
                                                            ticket.created_at,
                                                        )}
                                                    </span>

                                                    <span className="inline-flex items-center gap-1.5">
                                                        <MessageSquare size={13} />
                                                        {commentCount}{" "}
                                                        {pluralize(
                                                            commentCount,
                                                            "сообщение",
                                                            "сообщения",
                                                            "сообщений",
                                                        )}
                                                    </span>

                                                    <span className="inline-flex min-w-0 items-center gap-1.5">
                                                        <span className="text-(--text-muted)">
                                                            Автор:
                                                        </span>
                                                        <span className="truncate font-medium text-(--text-secondary)">
                                                            {creatorLabel}
                                                        </span>
                                                    </span>
                                                </div>

                                                {/* История статуса */}
                                                <div className="mt-3 border-t border-(--border) pt-2">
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

                                                {/* Нижняя строка */}
                                                <div className="mt-2 flex justify-end">
                                                    <Link
                                                        href={`/cabinet/tickets/${ticket.uuid}`}
                                                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-(--accent) transition-colors hover:bg-(--accent-dim)"
                                                    >
                                                        Открыть обращение
                                                        <ArrowUpRight size={14} />
                                                    </Link>
                                                </div>
                                            </div>
                                        </article>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    );
}

function SummaryCard({
    icon,
    label,
    value,
    description,
    accent,
}: {
    icon: React.ReactNode;
    label: string;
    value: number;
    description: string;
    accent: "default" | "accent" | "success";
}) {
    const iconClass =
        accent === "accent"
            ? "bg-(--accent-dim) text-(--accent)"
            : accent === "success"
              ? "bg-emerald-500/10 text-emerald-500"
              : "bg-(--bg-secondary) text-(--text-muted)";

    return (
        <div className="rounded-2xl border border-(--border) bg-(--bg-card) p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-xs font-medium text-(--text-muted)">
                        {label}
                    </p>
                    <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-(--text-primary)">
                        {value}
                    </p>
                    <p className="mt-1 text-xs text-(--text-muted)">
                        {description}
                    </p>
                </div>

                <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
                >
                    {icon}
                </div>
            </div>
        </div>
    );
}

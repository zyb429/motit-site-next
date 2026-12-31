// src/app/(cabinet)/cabinet/tickets/[uuid]/page.tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import {
    ArrowLeft,
    ArrowUpRight,
    MessageSquare,
    UserRound,
    Mail,
    Phone,
    Building2,
    Clock3,
    CalendarDays,
    Tag,
    ShieldCheck,
    CircleCheck,
    Ticket,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getTicket } from "@/lib/db/tickets";
import { StatusBadge } from "@/components/helpdesk/StatusBadge";
import { PriorityBadge } from "@/components/helpdesk/PriorityBadge";
import { TicketThread } from "@/components/helpdesk/TicketThread";
import { TicketAttachments } from "@/components/helpdesk/TicketAttachments";
import {
    getLastStatusChangeForClient,
    getStatusHistoryForClient,
} from "@/lib/db/ticket-status-history";
import { LastStatusChangeBlock } from "@/components/helpdesk/LastStatusChange";

export const dynamic = "force-dynamic";

function formatDateTime(
    value: Date | string | null | undefined,
): string {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default async function TicketPage({
    params,
}: {
    params: Promise<{ uuid: string }>;
}) {
    const user = await getCurrentUser();
    if (!user) return null;

    const { uuid } = await params;
    const ticket = await getTicket(uuid, user);
    if (!ticket) notFound();

    const [lastChange, history] = await Promise.all([
        getLastStatusChangeForClient(ticket.uuid),
        getStatusHistoryForClient(ticket.uuid),
    ]);

    const hasContacts = Boolean(
        ticket.contact_name ||
            ticket.contact_email ||
            ticket.contact_phone ||
            ticket.organization,
    );

    const createdAt = formatDateTime(ticket.created_at);

    return (
        <div className="flex-1 min-h-0 overflow-y-auto bg-(--bg-primary)">
            <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-9">
                {/* Навигация */}
                <Link
                    href="/cabinet/tickets"
                    className="group mb-5 inline-flex items-center gap-2 rounded-lg text-sm font-medium text-(--text-muted) transition-colors hover:text-(--accent) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--accent)"
                >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-(--border) bg-(--bg-card) transition-colors group-hover:border-(--accent)/40 group-hover:bg-(--accent-dim)">
                        <ArrowLeft size={15} />
                    </span>
                    Все обращения
                </Link>

                {/* Шапка обращения */}
                <header className="relative mb-6 overflow-hidden rounded-3xl border border-(--border) bg-(--bg-card)">
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-(--accent)" />
                    <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-(--accent-dim) opacity-60 blur-3xl" />

                    <div className="relative p-5 sm:p-7 lg:p-8">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-(--border) bg-(--bg-secondary) px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-(--text-muted)">
                                <Ticket size={12} />
                                Обращение в поддержку
                            </span>

                            {ticket.ticket_category?.name && (
                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-(--accent-dim) px-2.5 py-1 text-xs font-medium text-(--accent)">
                                    <Tag size={12} />
                                    {ticket.ticket_category.name}
                                </span>
                            )}
                        </div>

                        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0 flex-1">
                                <h1 className="max-w-4xl text-xl font-bold leading-tight tracking-tight text-(--text-primary) sm:text-2xl lg:text-3xl">
                                    {ticket.title}
                                </h1>

                                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-(--text-muted)">
                                    <span className="inline-flex items-center gap-1.5">
                                        <CalendarDays size={14} />
                                        Создано {createdAt}
                                    </span>

                                    {ticket.updated_at && (
                                        <span className="inline-flex items-center gap-1.5">
                                            <Clock3 size={14} />
                                            Обновлено{" "}
                                            {formatDateTime(ticket.updated_at)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2 lg:max-w-xs lg:justify-end">
                                <StatusBadge
                                    code={ticket.statuses?.code}
                                />
                                <PriorityBadge
                                    code={ticket.priorities?.code}
                                />
                            </div>
                        </div>

                        {ticket.statuses?.is_final && (
                            <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                                <CircleCheck
                                    size={18}
                                    className="mt-0.5 shrink-0 text-emerald-500"
                                />
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-(--text-primary)">
                                        Обращение завершено
                                    </p>
                                    <p className="mt-0.5 text-xs leading-relaxed text-(--text-muted)">
                                        Если у вас остались вопросы, создайте
                                        новое обращение или воспользуйтесь
                                        доступной перепиской.
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="mt-4 border-t border-(--border) pt-3">
                            <LastStatusChangeBlock
                                change={lastChange}
                                history={history}
                            />
                        </div>

                        {ticket.chat && (
                            <div className="mt-4">
                                <Link
                                    href={`/cabinet/chat/${ticket.chat.uuid}`}
                                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-(--border) bg-(--bg-secondary) px-4 py-2.5 text-sm font-semibold text-(--text-secondary) transition-all hover:border-(--accent)/40 hover:bg-(--accent-dim) hover:text-(--accent) sm:w-auto"
                                >
                                    <MessageSquare size={16} />
                                    Перейти в чат
                                    <ArrowUpRight size={14} />
                                </Link>
                            </div>
                        )}
                    </div>
                </header>

                {/* Основная область */}
                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <main className="min-w-0 space-y-5">
                        {/* Описание */}
                        {ticket.description ? (
                            <section className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card)">
                                <SectionHeading
                                    icon={<MessageSquare size={16} />}
                                    title="Описание обращения"
                                />

                                <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                                    <div className="whitespace-pre-wrap break-words text-sm leading-7 text-(--text-secondary)">
                                        {ticket.description}
                                    </div>
                                </div>
                            </section>
                        ) : (
                            <section className="rounded-2xl border border-dashed border-(--border) bg-(--bg-card)/50 p-5">
                                <p className="text-sm text-(--text-muted)">
                                    К обращению не добавлено описание.
                                </p>
                            </section>
                        )}

                        {/* Вложения */}
                        {ticket.attachments &&
                            ticket.attachments.length > 0 && (
                                <section className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) px-5 py-5 sm:px-6">
                                    <TicketAttachments
                                        attachments={ticket.attachments}
                                    />
                                </section>
                            )}

                        {/* Переписка */}
                        <section className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card) p-4 sm:p-5 lg:p-6">
                            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-(--border) pb-4">
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim) text-(--accent)">
                                        <MessageSquare size={19} />
                                    </div>

                                    <div className="min-w-0">
                                        <h2 className="text-base font-semibold text-(--text-primary)">
                                            Переписка
                                        </h2>
                                        <p className="mt-0.5 text-xs text-(--text-muted)">
                                            Сообщения по вашему обращению
                                        </p>
                                    </div>
                                </div>

                                <span className="inline-flex items-center gap-1.5 rounded-lg bg-(--bg-secondary) px-2.5 py-1.5 text-xs text-(--text-muted)">
                                    <ShieldCheck
                                        size={13}
                                        className="text-(--accent)"
                                    />
                                    Личная переписка
                                </span>
                            </div>

                            <TicketThread
                                ticketUuid={ticket.uuid}
                                comments={ticket.ticket_comments ?? []}
                                title=""
                                canPostInternal={false}
                                canPostExternal={true}
                            />
                        </section>
                    </main>

                    {/* Боковая информация */}
                    <aside className="min-w-0 space-y-5">
                        <section className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card)">
                            <SectionHeading
                                icon={<Ticket size={16} />}
                                title="О заявке"
                            />

                            <div className="space-y-4 px-5 py-5">
                                <InfoRow
                                    icon={<CalendarDays size={16} />}
                                    label="Дата создания"
                                    value={createdAt}
                                />

                                <InfoRow
                                    icon={<Clock3 size={16} />}
                                    label="Последнее обновление"
                                    value={formatDateTime(ticket.updated_at)}
                                />

                                {ticket.ticket_category?.name && (
                                    <InfoRow
                                        icon={<Tag size={16} />}
                                        label="Категория"
                                        value={ticket.ticket_category.name}
                                    />
                                )}

                                <div className="border-t border-(--border) pt-4">
                                    <p className="text-xs leading-relaxed text-(--text-muted)">
                                        Статус и приоритет обращения
                                        отображаются в верхней части страницы.
                                        Историю изменения статуса можно открыть
                                        по соответствующей строке.
                                    </p>
                                </div>
                            </div>
                        </section>

                        {hasContacts && (
                            <section className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card)">
                                <SectionHeading
                                    icon={<UserRound size={16} />}
                                    title="Контактная информация"
                                />

                                <div className="space-y-4 px-5 py-5">
                                    {ticket.contact_name && (
                                        <InfoRow
                                            icon={<UserRound size={16} />}
                                            label="Контактное лицо"
                                            value={ticket.contact_name}
                                        />
                                    )}

                                    {ticket.contact_email && (
                                        <InfoRow
                                            icon={<Mail size={16} />}
                                            label="Email"
                                            value={ticket.contact_email}
                                            href={`mailto:${ticket.contact_email}`}
                                        />
                                    )}

                                    {ticket.contact_phone && (
                                        <InfoRow
                                            icon={<Phone size={16} />}
                                            label="Телефон"
                                            value={ticket.contact_phone}
                                            href={`tel:${ticket.contact_phone}`}
                                        />
                                    )}

                                    {ticket.organization && (
                                        <InfoRow
                                            icon={<Building2 size={16} />}
                                            label="Предприятие"
                                            value={`${ticket.organization.name}${
                                                ticket.organization.inn
                                                    ? ` (ИНН ${ticket.organization.inn})`
                                                    : ""
                                            }`}
                                        />
                                    )}
                                </div>
                            </section>
                        )}

                        <div className="rounded-2xl border border-(--accent)/20 bg-(--accent-dim) p-5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-(--bg-card) text-(--accent)">
                                <ShieldCheck size={18} />
                            </div>

                            <h3 className="mt-3 text-sm font-semibold text-(--text-primary)">
                                Нужна помощь?
                            </h3>

                            <p className="mt-1.5 text-xs leading-relaxed text-(--text-secondary)">
                                Ответ службы поддержки появится в переписке
                                этого обращения. Вы можете написать
                                дополнительное сообщение ниже.
                            </p>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}

function SectionHeading({
    icon,
    title,
}: {
    icon: React.ReactNode;
    title: string;
}) {
    return (
        <div className="flex items-center gap-2.5 border-b border-(--border) px-5 py-4 sm:px-6">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim) text-(--accent)">
                {icon}
            </span>
            <h2 className="text-sm font-semibold text-(--text-primary)">
                {title}
            </h2>
        </div>
    );
}

function InfoRow({
    icon,
    label,
    value,
    href,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    href?: string;
}) {
    return (
        <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--bg-secondary) text-(--text-muted)">
                {icon}
            </span>

            <div className="min-w-0 flex-1">
                <p className="text-xs text-(--text-muted)">
                    {label}
                </p>

                {href ? (
                    <a
                        href={href}
                        className="mt-0.5 block break-all text-sm font-medium text-(--text-primary) transition-colors hover:text-(--accent)"
                    >
                        {value}
                    </a>
                ) : (
                    <p className="mt-0.5 break-words text-sm font-medium text-(--text-primary)">
                        {value}
                    </p>
                )}
            </div>
        </div>
    );
}

import Link from "next/link";
import {
    Plus,
    ArrowLeft,
    Ticket,
    ChevronRight,
    FolderOpen,
    Eye,
    EyeOff,
} from "lucide-react";
import { listTicketCategories } from "@/lib/db/ticket-categories";

export const dynamic = "force-dynamic";

export default async function AdminTicketCategoriesPage() {
    const categories = await listTicketCategories({
        includeInactive: true,
    });

    const activeCount = categories.filter((category) => category.is_active).length;
    const inactiveCount = categories.length - activeCount;
    const ticketsCount = categories.reduce(
        (total, category) => total + category._count.tickets,
        0,
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg-primary)">
            <header className="shrink-0 border-b border-(--border) bg-(--bg-card)">
                <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:min-h-[76px] sm:px-6">
                    <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                        <Link
                            href="/admin"
                            aria-label="Назад в панель управления"
                            className="flex size-9 shrink-0 items-center justify-center rounded-xl text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                        >
                            <ArrowLeft size={19} />
                        </Link>

                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim) sm:size-11">
                            <Ticket className="size-5 text-(--accent) sm:size-6" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="truncate text-sm font-bold text-(--text-primary) sm:text-lg">
                                Категории обращений
                            </h1>
                            <p className="truncate text-[11px] text-(--text-muted) sm:text-xs">
                                Управление категориями службы поддержки
                            </p>
                        </div>
                    </div>

                    <Link
                        href="/admin/ticket-categories/new"
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-(--accent) px-3 text-xs font-semibold text-(--bg-primary) shadow-sm transition-all hover:bg-(--accent-hover) sm:h-10 sm:gap-2 sm:px-4 sm:text-sm"
                    >
                        <Plus size={16} />
                        <span>Создать</span>
                    </Link>
                </div>
            </header>

            <main className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-6xl space-y-5 px-3 py-4 sm:space-y-6 sm:px-6 sm:py-6">
                    {/* Сводка */}
                    <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                        <div className="rounded-xl border border-(--border) bg-(--bg-card) p-3 sm:p-4">
                            <div className="flex items-center gap-2 text-(--text-muted)">
                                <FolderOpen size={15} />
                                <span className="text-[11px] sm:text-xs">
                                    Всего категорий
                                </span>
                            </div>
                            <p className="mt-2 text-xl font-bold tabular-nums text-(--text-primary) sm:text-2xl">
                                {categories.length}
                            </p>
                        </div>

                        <div className="rounded-xl border border-(--border) bg-(--bg-card) p-3 sm:p-4">
                            <div className="flex items-center gap-2 text-(--text-muted)">
                                <Eye size={15} />
                                <span className="text-[11px] sm:text-xs">
                                    Активные
                                </span>
                            </div>
                            <p className="mt-2 text-xl font-bold tabular-nums text-(--accent) sm:text-2xl">
                                {activeCount}
                            </p>
                        </div>

                        <div className="col-span-2 rounded-xl border border-(--border) bg-(--bg-card) p-3 sm:col-span-1 sm:p-4">
                            <div className="flex items-center gap-2 text-(--text-muted)">
                                <Ticket size={15} />
                                <span className="text-[11px] sm:text-xs">
                                    Обращений по категориям
                                </span>
                            </div>
                            <p className="mt-2 text-xl font-bold tabular-nums text-(--text-primary) sm:text-2xl">
                                {ticketsCount}
                            </p>
                        </div>
                    </section>

                    {/* Заголовок списка */}
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-sm font-semibold text-(--text-primary) sm:text-base">
                                Все категории
                            </h2>
                            <p className="mt-0.5 text-[11px] text-(--text-muted) sm:text-xs">
                                Категории используются при создании обращений
                            </p>
                        </div>

                        {inactiveCount > 0 && (
                            <span className="shrink-0 rounded-lg border border-(--border) bg-(--bg-card) px-2.5 py-1.5 text-[10px] text-(--text-muted) sm:text-xs">
                                Скрытых: {inactiveCount}
                            </span>
                        )}
                    </div>

                    {/* Список */}
                    {categories.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-(--border) bg-(--bg-card) px-5 py-12 text-center sm:py-16">
                            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-(--accent-dim)">
                                <Ticket className="size-7 text-(--accent)" />
                            </div>

                            <h3 className="mt-4 text-base font-semibold text-(--text-primary)">
                                Категорий пока нет
                            </h3>

                            <p className="mx-auto mt-1 max-w-sm text-sm text-(--text-muted)">
                                Создайте первую категорию, чтобы упорядочить
                                обращения пользователей.
                            </p>

                            <Link
                                href="/admin/ticket-categories/new"
                                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-(--accent) px-4 text-sm font-semibold text-(--bg-primary) transition-colors hover:bg-(--accent-hover)"
                            >
                                <Plus size={16} />
                                Создать категорию
                            </Link>
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-(--border) bg-(--bg-card)">
                            <div className="hidden grid-cols-[minmax(0,1fr)_120px_120px_32px] items-center gap-4 border-b border-(--border) bg-(--bg-secondary) px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-(--text-muted) sm:grid sm:px-5">
                                <span>Категория</span>
                                <span>Обращения</span>
                                <span>Положение</span>
                                <span />
                            </div>

                            <div className="divide-y divide-(--border)">
                                {categories.map((category) => (
                                    <Link
                                        key={category.uuid}
                                        href={`/admin/ticket-categories/${category.uuid}`}
                                        className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3.5 transition-colors hover:bg-(--bg-secondary)/70 sm:grid-cols-[minmax(0,1fr)_120px_120px_32px] sm:gap-4 sm:px-5 sm:py-4"
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim) sm:size-11">
                                                {category.icon ? (
                                                    <span className="text-lg">
                                                        {category.icon}
                                                    </span>
                                                ) : (
                                                    <Ticket className="size-5 text-(--accent)" />
                                                )}
                                            </div>

                                            <div className="min-w-0">
                                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                    <span className="truncate text-sm font-semibold text-(--text-primary) transition-colors group-hover:text-(--accent) sm:text-[15px]">
                                                        {category.name}
                                                    </span>

                                                    <span
                                                        className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-semibold sm:text-[10px] ${
                                                            category.is_active
                                                                ? "bg-(--accent-dim) text-(--accent)"
                                                                : "bg-(--bg-secondary) text-(--text-muted)"
                                                        }`}
                                                    >
                                                        {category.is_active ? (
                                                            <>
                                                                <Eye size={10} />
                                                                Активна
                                                            </>
                                                        ) : (
                                                            <>
                                                                <EyeOff size={10} />
                                                                Скрыта
                                                            </>
                                                        )}
                                                    </span>
                                                </div>

                                                <p className="mt-1 truncate text-[11px] text-(--text-muted) sm:text-xs">
                                                    /{category.slug}
                                                </p>

                                                {category.description && (
                                                    <p className="mt-1 hidden truncate text-xs text-(--text-secondary) md:block">
                                                        {category.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-end gap-1 sm:items-start">
                                            <span className="text-sm font-semibold tabular-nums text-(--text-primary)">
                                                {category._count.tickets}
                                            </span>
                                            <span className="text-[10px] text-(--text-muted) sm:hidden">
                                                обращений
                                            </span>
                                        </div>

                                        <div className="hidden sm:block">
                                            <span className="inline-flex items-center rounded-lg border border-(--border) bg-(--bg-secondary) px-2.5 py-1 text-xs tabular-nums text-(--text-secondary)">
                                                #{category.sort_order}
                                            </span>
                                        </div>

                                        <ChevronRight className="hidden size-4 text-(--text-muted) transition-transform group-hover:translate-x-0.5 group-hover:text-(--accent) sm:block" />
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

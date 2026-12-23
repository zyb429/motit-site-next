// src/app/(admin)/admin/ticket-categories/page.tsx
import Link from "next/link";
import { Plus, ArrowLeft, Ticket } from "lucide-react";
import { listTicketCategories } from "@/lib/db/ticket-categories";

export const dynamic = "force-dynamic";

export default async function AdminTicketCategoriesPage() {
    const categories = await listTicketCategories({ includeInactive: true });

    return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-(--bg-primary)">
            {/* ==================== ХЕДЕР (как в категориях блога) ==================== */}
            <header className="shrink-0 bg-(--bg-card) border-b border-(--border)">
                <div className="min-h-14 sm:h-20 flex items-center px-3 sm:px-6 max-w-6xl mx-auto w-full py-2 sm:py-0">
                    <div className="flex items-center justify-between gap-2 sm:gap-3 w-full min-w-0">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <Link
                                href="/admin"
                                className="text-(--text-muted) hover:text-(--text-primary) transition-colors shrink-0 p-1"
                                aria-label="Назад"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div className="w-9 h-9 sm:w-12 sm:h-12 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                                <Ticket className="w-4 h-4 sm:w-6 sm:h-6 text-(--accent)" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-sm sm:text-xl font-bold text-(--text-primary) truncate">
                                    Категории обращений
                                </h1>
                                <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                                    Всего: {categories.length}
                                </p>
                            </div>
                        </div>

                        <Link
                            href="/admin/ticket-categories/new"
                            className="px-3 sm:px-5 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) flex items-center gap-1.5 sm:gap-2 shadow-sm hover:shadow transition-all font-medium text-xs sm:text-sm shrink-0"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Создать</span>
                        </Link>
                    </div>
                </div>
            </header>

            <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-8">
                <div className="max-w-6xl mx-auto w-full">
                    {categories.length === 0 ? (
                        <div className="bg-(--bg-card) rounded-xl border border-dashed border-(--border) p-8 sm:p-12 text-center">
                            <div className="w-16 h-16 bg-(--bg-secondary) rounded-full flex items-center justify-center mx-auto mb-4">
                                <Ticket className="w-8 h-8 text-(--text-muted)" />
                            </div>
                            <h3 className="text-lg font-semibold text-(--text-primary) mb-1">
                                Категорий пока нет
                            </h3>
                            <p className="text-sm text-(--text-secondary) mb-4">
                                Создайте первую категорию обращений, чтобы она
                                появилась здесь
                            </p>
                            <Link
                                href="/admin/ticket-categories/new"
                                className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) transition-colors font-medium"
                            >
                                <Plus className="w-4 h-4" />
                                Создать категорию
                            </Link>
                        </div>
                    ) : (
                        <ul className="space-y-2.5 sm:space-y-3">
                            {categories.map((c) => (
                                <li key={c.uuid}>
                                    <Link
                                        href={`/admin/ticket-categories/${c.uuid}`}
                                        className="group flex items-center justify-between gap-3 p-3 sm:p-4 rounded-xl bg-(--bg-card) border border-(--border) hover:border-(--border-hover) hover:shadow-md transition-all"
                                    >
                                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                                            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                                                {c.icon ? (
                                                    <span className="text-base sm:text-lg">
                                                        {c.icon}
                                                    </span>
                                                ) : (
                                                    <Ticket className="w-4 h-4 sm:w-5 sm:h-5 text-(--accent)" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-sm sm:text-base text-(--text-primary) font-semibold truncate">
                                                    {c.name}
                                                </div>
                                                <div className="text-[11px] sm:text-xs text-(--text-muted) truncate">
                                                    /{c.slug} · тикетов:{" "}
                                                    {c._count.tickets}
                                                    {!c.is_active &&
                                                        " · скрыта"}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="text-[11px] sm:text-xs text-(--text-muted) shrink-0">
                                            #{c.sort_order}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </main>
        </div>
    );
}

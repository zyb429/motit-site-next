import Link from "next/link";
import { ArrowLeft, Plus, Ticket } from "lucide-react";
import { TicketCategoryForm } from "@/components/admin/TicketCategoryForm";

export const dynamic = "force-dynamic";

export default function NewTicketCategoryPage() {
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg-primary)">
            <header className="shrink-0 border-b border-(--border) bg-(--bg-card)">
                <div className="mx-auto flex min-h-16 w-full max-w-4xl items-center gap-3 px-3 py-3 sm:min-h-[76px] sm:px-6">
                    <Link
                        href="/admin/ticket-categories"
                        aria-label="К списку категорий"
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                    >
                        <ArrowLeft size={19} />
                    </Link>

                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                        <Plus className="size-5 text-(--accent)" />
                    </div>

                    <div className="min-w-0">
                        <h1 className="truncate text-sm font-bold text-(--text-primary) sm:text-lg">
                            Новая категория
                        </h1>
                        <p className="truncate text-[11px] text-(--text-muted) sm:text-xs">
                            Создание категории обращений
                        </p>
                    </div>
                </div>
            </header>

            <main className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-4xl px-3 py-4 sm:px-6 sm:py-6">
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-(--border) bg-(--bg-card) p-3.5 sm:p-4">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim)">
                            <Ticket size={18} className="text-(--accent)" />
                        </div>

                        <div className="min-w-0">
                            <h2 className="text-sm font-semibold text-(--text-primary)">
                                Основная информация
                            </h2>
                            <p className="mt-1 text-xs leading-relaxed text-(--text-muted)">
                                Укажите название, адрес категории и параметры
                                отображения. После создания категорию можно
                                будет использовать в обращениях.
                            </p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-(--border) bg-(--bg-card) p-3.5 sm:p-6">
                        <TicketCategoryForm />
                    </div>
                </div>
            </main>
        </div>
    );
}

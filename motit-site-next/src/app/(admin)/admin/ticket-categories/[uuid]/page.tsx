import Link from "next/link";
import { notFound } from "next/navigation";
import {
    ArrowLeft,
    Pencil,
    Ticket,
    Hash,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { TicketCategoryForm } from "@/components/admin/TicketCategoryForm";

export const dynamic = "force-dynamic";

export default async function EditTicketCategoryPage({
    params,
}: {
    params: Promise<{ uuid: string }>;
}) {
    const { uuid } = await params;

    const category = await prisma.ticket_categories.findUnique({
        where: { uuid },
    });

    if (!category) notFound();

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
                        <Pencil className="size-5 text-(--accent)" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <h1 className="truncate text-sm font-bold text-(--text-primary) sm:text-lg">
                            Редактирование категории
                        </h1>
                        <p className="truncate text-[11px] text-(--text-muted) sm:text-xs">
                            {category.name}
                        </p>
                    </div>

                    <span
                        className={`hidden shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold sm:inline-flex ${
                            category.is_active
                                ? "bg-(--accent-dim) text-(--accent)"
                                : "bg-(--bg-secondary) text-(--text-muted)"
                        }`}
                    >
                        {category.is_active ? "Активна" : "Скрыта"}
                    </span>
                </div>
            </header>

            <main className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-4xl space-y-4 px-3 py-4 sm:space-y-5 sm:px-6 sm:py-6">
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-(--border) bg-(--bg-card) p-3.5 sm:p-4">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim)">
                            {category.icon ? (
                                <span className="text-lg">{category.icon}</span>
                            ) : (
                                <Ticket size={18} className="text-(--accent)" />
                            )}
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-(--text-primary)">
                                {category.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-(--text-muted)">
                                /{category.slug}
                            </p>
                        </div>

                        <div className="flex items-center gap-1.5 rounded-lg border border-(--border) bg-(--bg-secondary) px-2.5 py-1.5 text-xs text-(--text-secondary)">
                            <Hash size={13} />
                            {category.sort_order}
                        </div>

                        <div className="w-full border-t border-(--border) pt-2.5 text-[11px] text-(--text-muted) sm:w-auto sm:border-0 sm:pt-0 sm:text-xs">
                            UUID: <span className="select-all font-mono">{category.uuid}</span>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-(--border) bg-(--bg-card) p-3.5 sm:p-6">
                        <div className="mb-5">
                            <h2 className="text-sm font-semibold text-(--text-primary)">
                                Параметры категории
                            </h2>
                            <p className="mt-1 text-xs text-(--text-muted)">
                                Измените данные категории и сохраните изменения.
                            </p>
                        </div>

                        <TicketCategoryForm
                            initial={{
                                uuid: category.uuid,
                                name: category.name,
                                slug: category.slug,
                                description: category.description ?? "",
                                icon: category.icon ?? "",
                                sortOrder: category.sort_order,
                                isActive: category.is_active,
                            }}
                        />
                    </div>
                </div>
            </main>
        </div>
    );
}

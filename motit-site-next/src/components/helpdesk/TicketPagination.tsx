"use client";

import { useSearchParams } from "next/navigation";
import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface TicketPaginationProps {
    page: number;
    totalPages: number;
    total: number;
    pageSize: number;
}

export function TicketPagination({
    page,
    totalPages,
    total,
    pageSize,
}: TicketPaginationProps) {
    const searchParams = useSearchParams();
    if (totalPages <= 1) return null;

    const start = (page - 1) * pageSize + 1;
    const end = Math.min(page * pageSize, total);
    const hrefForPage = (targetPage: number) => {
        const params = new URLSearchParams(searchParams.toString());
        if (targetPage > 1) params.set("page", String(targetPage));
        else params.delete("page");
        const query = params.toString();
        return `/admin/tickets${query ? `?${query}` : ""}`;
    };

    return (
        <div className="mt-8 border-t border-(--border) pt-5 sm:mt-10 sm:pt-6">
            <div className="mb-5 flex flex-col items-center justify-between gap-2 sm:flex-row">
                <p className="text-center text-xs text-(--text-muted) sm:text-left sm:text-sm">
                    Показаны{" "}
                    <span className="font-semibold tabular-nums text-(--text-primary)">
                        {start}–{end}
                    </span>
                    {" из "}
                    <span className="font-semibold tabular-nums text-(--text-primary)">
                        {total}
                    </span>{" "}
                    тикетов
                </p>
                <p className="text-xs text-(--text-muted) sm:text-sm">
                    Страница{" "}
                    <span className="font-semibold tabular-nums text-(--text-primary)">
                        {page}
                    </span>{" "}
                    из{" "}
                    <span className="font-semibold tabular-nums text-(--text-primary)">
                        {totalPages}
                    </span>
                </p>
            </div>
            <UnifiedPagination
                currentPage={page}
                totalPages={totalPages}
                hrefForPage={hrefForPage}
            />
        </div>
    );
}

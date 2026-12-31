"use client";

import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface CategoriesPaginationProps {
    currentPage: number;
    totalPages: number;
    query: string;
}

export function CategoriesPagination({
    currentPage,
    totalPages,
    query,
}: CategoriesPaginationProps) {
    const hrefForPage = (page: number) => {
        const sp = new URLSearchParams();
        if (query) sp.set("q", query);
        if (page > 1) sp.set("page", String(page));
        return `/admin/categories${sp.toString() ? `?${sp.toString()}` : ""}`;
    };

    return (
        <UnifiedPagination
            currentPage={currentPage}
            totalPages={totalPages}
            hrefForPage={hrefForPage}
        />
    );
}

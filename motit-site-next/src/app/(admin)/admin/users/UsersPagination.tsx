"use client";

import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface UsersPaginationProps {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
}

export function UsersPagination({
    currentPage,
    totalPages,
}: UsersPaginationProps) {
    const hrefForPage = (page: number) => {
        const sp = new URLSearchParams();

        if (page > 1) {
            sp.set("page", String(page));
        }

        return `/admin/users${sp.toString() ? `?${sp.toString()}` : ""}`;
    };

    return (
        <UnifiedPagination
            currentPage={currentPage}
            totalPages={totalPages}
            hrefForPage={hrefForPage}
        />
    );
}

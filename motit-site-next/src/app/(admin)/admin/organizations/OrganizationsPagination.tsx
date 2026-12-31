"use client";

import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface OrganizationsPaginationProps {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
}

export function OrganizationsPagination({
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage,
}: OrganizationsPaginationProps) {
    const hrefForPage = (page: number) => {
        const params = new URLSearchParams();

        if (page > 1) {
            params.set("page", String(page));
        }

        const query = params.toString();

        return `/admin/organizations${query ? `?${query}` : ""}`;
    };

    return (
        <UnifiedPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalItems}
            itemsPerPage={itemsPerPage}
            itemLabel="организаций"
            hrefForPage={hrefForPage}
        />
    );
}

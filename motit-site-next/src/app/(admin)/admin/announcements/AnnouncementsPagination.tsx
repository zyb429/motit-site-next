"use client";

import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface AnnouncementsPaginationProps {
    currentPage: number;
    totalPages: number;
}

export function AnnouncementsPagination({
    currentPage,
    totalPages,
}: AnnouncementsPaginationProps) {
    const hrefForPage = (page: number) => {
        const sp = new URLSearchParams();
        if (page > 1) sp.set("page", String(page));
        return `/admin/announcements${sp.toString() ? `?${sp.toString()}` : ""}`;
    };

    return (
        <UnifiedPagination
            currentPage={currentPage}
            totalPages={totalPages}
            hrefForPage={hrefForPage}
        />
    );
}

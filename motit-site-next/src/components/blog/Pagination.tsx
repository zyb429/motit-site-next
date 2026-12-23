import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    baseUrl: string;
}

export function Pagination({
    currentPage,
    totalPages,
    baseUrl,
}: PaginationProps) {
    const buildUrl = (page: number) => {
        const url = new URL(baseUrl, "http://localhost:3000");
        if (page > 1) url.searchParams.set("page", String(page));
        else url.searchParams.delete("page");
        return url.pathname + url.search;
    };

    return (
        <UnifiedPagination
            currentPage={currentPage}
            totalPages={totalPages}
            hrefForPage={buildUrl}
        />
    );
}

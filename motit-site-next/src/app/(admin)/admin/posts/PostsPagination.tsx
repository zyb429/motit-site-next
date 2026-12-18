"use client";

import { UnifiedPagination } from "@/components/ui/UnifiedPagination";

interface PostsPaginationProps {
  currentPage: number;
  totalPages: number;
  query: string;
  status: string;
  sort: string;
  dir: string;
  totalItems: number;
  itemsPerPage: number;
}

export function PostsPagination({
  currentPage,
  totalPages,
  query,
  status,
  sort,
  dir,
  totalItems,
  itemsPerPage,
}: PostsPaginationProps) {
  const hrefForPage = (page: number) => {
    const sp = new URLSearchParams();
    if (query) sp.set("q", query);
    if (status && status !== "all") sp.set("status", status);
    sp.set("sort", sort);
    sp.set("dir", dir);
    if (page > 1) sp.set("page", String(page));
    return `/admin/posts?${sp.toString()}`;
  };

  return (
    <UnifiedPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalItems={totalItems}
        itemsPerPage={itemsPerPage}
        itemLabel="постов"
        hrefForPage={hrefForPage}
    />
  );
}

"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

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

  const getPageNumbers = () => {
    const rangeWithDots: (number | string)[] = [];
    const delta = 2;
    let lastAdded: number | string = 0;

    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= page - delta && i <= page + delta)
      ) {
        rangeWithDots.push(i);
        lastAdded = i;
      } else if (lastAdded !== "...") {
        rangeWithDots.push("...");
        lastAdded = "...";
      }
    }

    return rangeWithDots;
  };

  const pageNumbers = getPageNumbers();

  const buildUrl = (targetPage: number) => {
    const params = new URLSearchParams(searchParams.toString());

    if (targetPage > 1) {
      params.set("page", String(targetPage));
    } else {
      params.delete("page");
    }

    const query = params.toString();

    return `/admin/tickets${query ? `?${query}` : ""}`;
  };

  return (
    <div className="mt-8 border-t border-(--border) pt-5 sm:mt-10 sm:pt-6">
      <div className="mb-5 flex flex-col items-center justify-between gap-2 sm:flex-row">
        <p className="text-center text-xs text-(--text-muted) sm:text-left sm:text-sm">
          Показаны{" "}
          <span className="font-semibold text-(--text-primary) tabular-nums">
            {start}–{end}
          </span>
          {" из "}
          <span className="font-semibold text-(--text-primary) tabular-nums">
            {total}
          </span>
          {" тикетов"}
        </p>

        <p className="text-xs text-(--text-muted) sm:text-sm">
          Страница{" "}
          <span className="font-semibold text-(--text-primary) tabular-nums">
            {page}
          </span>{" "}
          из{" "}
          <span className="font-semibold text-(--text-primary) tabular-nums">
            {totalPages}
          </span>
        </p>
      </div>

      <div className="flex w-full justify-center">
        <nav
          className="flex items-center gap-0.5 sm:gap-1"
          aria-label="Пагинация"
          role="navigation"
        >
          {page > 1 ? (
            <Link
              href={buildUrl(page - 1)}
              className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) hover:text-(--text-primary) hover:border-(--accent) active:scale-95 transition-colors"
              aria-label="Предыдущая страница"
              prefetch={true}
              scroll={false}
            >
              <ChevronLeft size={14} className="sm:w-4.5 sm:h-4.5" />
            </Link>
          ) : (
            <span className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) opacity-50 cursor-not-allowed pointer-events-none">
              <ChevronLeft size={14} className="sm:w-4.5 sm:h-4.5" />
            </span>
          )}

          {pageNumbers.map((item, index) => {
            if (item === "...") {
              return (
                <span
                  key={`ellipsis-${index}`}
                  className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 text-(--text-muted) select-none text-xs sm:text-sm"
                >
                  …
                </span>
              );
            }

            const pageNum = item as number;
            const isActive = pageNum === page;

            if (isActive) {
              return (
                <span
                  key={pageNum}
                  className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg text-xs sm:text-sm bg-(--accent) text-(--bg-primary) font-medium cursor-default pointer-events-none"
                  aria-current="page"
                >
                  {pageNum}
                </span>
              );
            }

            return (
              <Link
                key={pageNum}
                href={buildUrl(pageNum)}
                className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg text-xs sm:text-sm bg-(--bg-card) border border-(--border) text-(--text-muted) hover:text-(--text-primary) hover:border-(--accent) active:scale-95 transition-colors"
                prefetch={true}
                scroll={false}
              >
                {pageNum}
              </Link>
            );
          })}

          {page < totalPages ? (
            <Link
              href={buildUrl(page + 1)}
              className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) hover:text-(--text-primary) hover:border-(--accent) active:scale-95 transition-colors"
              aria-label="Следующая страница"
              prefetch={true}
              scroll={false}
            >
              <ChevronRight size={14} className="sm:w-4.5 sm:h-4.5" />
            </Link>
          ) : (
            <span className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) opacity-50 cursor-not-allowed pointer-events-none">
              <ChevronRight size={14} className="sm:w-4.5 sm:h-4.5" />
            </span>
          )}
        </nav>
      </div>
    </div>
  );
}

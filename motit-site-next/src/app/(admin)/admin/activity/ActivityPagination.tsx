"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface ActivityPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  scrollTargetId?: string;
}

export function ActivityPagination({
  currentPage,
  totalPages,
  onPageChange,
  disabled = false,
  scrollTargetId,
}: ActivityPaginationProps) {
  if (totalPages <= 1) return null;

  const getPageNumbers = () => {
    const rangeWithDots: (number | string)[] = [];
    const delta = 2;
    let lastAdded: number | string = 0;

    for (let i = 1; i <= totalPages; i++) {
      if (
        i === 1 ||
        i === totalPages ||
        (i >= currentPage - delta && i <= currentPage + delta)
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

  const goTo = (page: number) => {
    if (disabled) return;
    if (page < 1 || page > totalPages || page === currentPage) return;
    onPageChange(page);

    if (scrollTargetId) {
      const el = document.getElementById(scrollTargetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const navButtonClass =
    "flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) hover:text-(--text-primary) hover:border-(--accent) active:scale-95 transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none";

  return (
    <nav
      className="flex items-center gap-0.5 sm:gap-1"
      aria-label="Пагинация"
      role="navigation"
    >
      {currentPage > 1 ? (
        <button
          type="button"
          onClick={() => goTo(currentPage - 1)}
          disabled={disabled}
          className={navButtonClass}
          aria-label="Предыдущая страница"
        >
          <ChevronLeft size={14} className="sm:w-4.5 sm:h-4.5" />
        </button>
      ) : (
        <span className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) opacity-50 cursor-not-allowed pointer-events-none">
          <ChevronLeft size={14} className="sm:w-4.5 sm:h-4.5" />
        </span>
      )}

      {pageNumbers.map((page, index) => {
        if (page === "...") {
          return (
            <span
              key={`ellipsis-${index}`}
              className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 text-(--text-muted) select-none text-xs sm:text-sm"
            >
              …
            </span>
          );
        }

        const pageNum = page as number;
        const isActive = pageNum === currentPage;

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
          <button
            key={pageNum}
            type="button"
            onClick={() => goTo(pageNum)}
            disabled={disabled}
            className={`${navButtonClass} text-xs sm:text-sm`}
          >
            {pageNum}
          </button>
        );
      })}

      {currentPage < totalPages ? (
        <button
          type="button"
          onClick={() => goTo(currentPage + 1)}
          disabled={disabled}
          className={navButtonClass}
          aria-label="Следующая страница"
        >
          <ChevronRight size={14} className="sm:w-4.5 sm:h-4.5" />
        </button>
      ) : (
        <span className="flex items-center justify-center min-w-7 h-7 sm:min-w-9 sm:h-9 rounded-lg bg-(--bg-card) border border-(--border) text-(--text-muted) opacity-50 cursor-not-allowed pointer-events-none">
          <ChevronRight size={14} className="sm:w-4.5 sm:h-4.5" />
        </span>
      )}
    </nav>
  );
}
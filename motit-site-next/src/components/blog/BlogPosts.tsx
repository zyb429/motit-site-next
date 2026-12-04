"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { BlogCard } from "./BlogCard";
import { ViewModeToggle, type ViewMode } from "./ViewModeToggle";
import { useIsMobile } from "@/hooks/use-mobile";
import type { PostListItem } from "@/lib/db/posts";
import type { LanguageCode } from "@/lib/i18n";

interface BlogPostsProps {
  posts: PostListItem[];
  initialViewMode?: ViewMode;
  timezone?: string;
  locale?: LanguageCode;
}

const POSTS_PER_PAGE = 8;

export function BlogPosts({
  posts,
  initialViewMode = "list",
  timezone = "Europe/Minsk",
  locale = "ru",
}: BlogPostsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();

  const raw = searchParams.get("view");

  const selectedViewMode: ViewMode =
    raw === "list" || raw === "tiles" || raw === "grid"
      ? raw
      : initialViewMode;

  const viewMode: ViewMode = isMobile ? "list" : selectedViewMode;

  // Пагинация
  const totalPages = Math.ceil(posts.length / POSTS_PER_PAGE);

  const rawPage = Number(searchParams.get("page") || 1);
  const currentPage = Math.min(
    Math.max(Number.isInteger(rawPage) ? rawPage : 1, 1),
    Math.max(totalPages, 1),
  );

  const startIndex = (currentPage - 1) * POSTS_PER_PAGE;
  const currentPosts = posts.slice(
    startIndex,
    startIndex + POSTS_PER_PAGE,
  );

  const updateQuery = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());

    if (value === null) {
      params.delete(key);
    } else {
      params.set(key, value);
    }

    const qs = params.toString();

    router.push(`${pathname}${qs ? `?${qs}` : ""}`, {
      scroll: false,
    });
  };

  const setViewMode = (next: ViewMode) => {
    updateQuery("view", next === "list" ? null : next);
  };

  const setPage = (page: number) => {
    if (page < 1 || page > totalPages || page === currentPage) return;

    updateQuery("page", page === 1 ? null : String(page));

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const renderCards = () => {
    if (viewMode === "list") {
      return (
        <div className="space-y-4">
          {currentPosts.map((post) => (
            <BlogCard
              key={post.id}
              post={post}
              variant="list"
              timezone={timezone}
              locale={locale}
            />
          ))}
        </div>
      );
    }

    if (viewMode === "tiles") {
      return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {currentPosts.map((post) => (
            <BlogCard
              key={post.id}
              post={post}
              variant="tiles"
              timezone={timezone}
              locale={locale}
            />
          ))}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {currentPosts.map((post) => (
          <BlogCard
            key={post.id}
            post={post}
            variant="grid"
            timezone={timezone}
            locale={locale}
          />
        ))}
      </div>
    );
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pages = Array.from(
      { length: totalPages },
      (_, index) => index + 1,
    );

    return (
      <nav
        aria-label="Навигация по страницам статей"
        className="mt-8 flex flex-wrap items-center justify-center gap-2"
      >
        <button
          type="button"
          onClick={() => setPage(currentPage - 1)}
          disabled={currentPage === 1}
          className="rounded-xl border border-(--border) px-3 py-2 text-sm text-(--text-secondary) transition-colors hover:border-(--accent) hover:text-(--accent) disabled:pointer-events-none disabled:opacity-40"
        >
          Назад
        </button>

        {pages.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => setPage(page)}
            aria-current={page === currentPage ? "page" : undefined}
            className={`flex h-9 min-w-9 items-center justify-center rounded-xl border px-3 text-sm font-medium transition-colors ${
              page === currentPage
                ? "border-(--accent) bg-(--accent) text-white"
                : "border-(--border) text-(--text-secondary) hover:border-(--accent) hover:text-(--accent)"
            }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => setPage(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="rounded-xl border border-(--border) px-3 py-2 text-sm text-(--text-secondary) transition-colors hover:border-(--accent) hover:text-(--accent) disabled:pointer-events-none disabled:opacity-40"
        >
          Далее
        </button>
      </nav>
    );
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wider text-(--text-muted)">
          Статьи
          {posts.length > 0 && (
            <span className="ml-2 normal-case tracking-normal">
              ({posts.length})
            </span>
          )}
        </h2>

        {!isMobile && (
          <ViewModeToggle
            value={viewMode}
            onChange={setViewMode}
          />
        )}
      </div>

      {currentPosts.length > 0 ? (
        renderCards()
      ) : (
        <div className="rounded-2xl border border-(--border) bg-(--bg-card) px-4 py-12 text-center text-sm text-(--text-muted)">
          Статьи не найдены
        </div>
      )}

      {renderPagination()}

      {totalPages > 1 && (
        <p className="mt-3 text-center text-xs text-(--text-muted)">
          Страница {currentPage} из {totalPages}
        </p>
      )}
    </div>
  );
}
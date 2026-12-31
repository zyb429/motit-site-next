// src/app/(admin)/admin/posts/page.tsx
import Link from "next/link";
import Image from "next/image";
import {
    Plus,
    FileText,
    CheckCircle2,
    Clock,
    Image as ImageIcon,
    Tag,
    ArrowLeft,
    User,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@generated/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getSiteSettings } from "@/lib/db/site-settings";
import { formatDate } from "@/lib/format-date";
import { DeletePostButton } from "./DeletePostButton";
import { StatusToggleButton } from "./StatusToggleButton";
import { EditPostButton } from "./EditPostButton";
import { PostsPagination } from "./PostsPagination";
import { SearchBox } from "@/components/admin/SearchBox";

async function getPosts(
    sortKey: PostsSortKey,
    sortDirection: PostsSortDirection,
) {
    const user = await getCurrentUser();
    if (!user) return [];

    const isAdmin = user.isAdmin;

    const orderBy: Prisma.postsOrderByWithRelationInput[] =
        sortKey === "title"
            ? [{ title: sortDirection }, { updated_at: "desc" }]
            : sortKey === "slug"
              ? [{ slug: sortDirection }, { updated_at: "desc" }]
              : sortKey === "author"
                ? [
                      { author: { full_name: sortDirection } },
                      { author: { username: sortDirection } },
                      { updated_at: "desc" },
                  ]
                : sortKey === "status"
                  ? [
                        { post_status: sortDirection },
                        { published_at: "desc" },
                        { updated_at: "desc" },
                    ]
                  : [
                        { published_at: sortDirection },
                        { created_at: sortDirection },
                        { updated_at: "desc" },
                    ];

    const rows = await prisma.posts.findMany({
        where: isAdmin
            ? {}
            : {
                  OR: [
                      { author_id: user.id },
                      {
                          collaborators: {
                              some: {
                                  user_id: user.id,
                              },
                          },
                      },
                  ],
              },
        orderBy,
        take: 1000,
        include: {
            author: { include: { avatar: true } },
            posts_categories_links: { include: { categories: true } },
            featured_image: true,
            collaborators: {
                where: {
                    user_id: user.id,
                },
                select: {
                    role: true,
                },
            },
        },
    });

    return rows.map((p) => {
        const isOwner = isAdmin || p.author_id === user.id;
        const collaboratorRole = p.collaborators[0]?.role;
        const canEdit = isOwner || collaboratorRole === "editor";
        const canManage = isOwner;

        return {
            id: p.id,
            documentId: p.document_id ?? null,
            title: p.title ?? "",
            slug: p.slug ?? null,
            excerpt: p.excerpt ?? null,
            post_status: p.post_status ?? null,
            publishedAt: p.published_at?.toISOString() ?? null,
            createdAt: p.created_at?.toISOString() ?? null,
            updatedAt: p.updated_at?.toISOString() ?? null,
            canEdit,
            canManage,
            featuredImage: p.featured_image
                ? {
                      id: p.featured_image.id,
                      url: p.featured_image.url ?? null,
                      name: p.featured_image.name ?? null,
                  }
                : null,
            author: p.author
                ? {
                      username: p.author.username ?? "",
                      full_name: p.author.full_name ?? null,
                      avatar_url: p.author.avatar?.url ?? null,
                  }
                : null,
            categories:
                p.posts_categories_links
                    ?.map((l) => l.categories)
                    .filter((c): c is NonNullable<typeof c> => Boolean(c))
                    .map((c) => ({
                        name: c.name ?? "",
                        slug: c.slug ?? null,
                    })) ?? [],
        };
    });
}

type PostAuthor = {
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
};

type PostWithAuthor = {
    author: PostAuthor | null;
};

function getAuthorInfo(post: PostWithAuthor): {
    name: string;
    username: string;
    avatarUrl: string | null;
} | null {
    const author = post.author;
    if (!author) return null;
    const username = author.username || "";
    const fullName = author.full_name || username;
    if (!fullName && !username) return null;
    return {
        name: fullName || username,
        username,
        avatarUrl: author.avatar_url ?? null,
    };
}

type PostsSortKey = "title" | "author" | "date" | "slug" | "status";
type PostsSortDirection = "asc" | "desc";

const SORT_KEYS: PostsSortKey[] = ["title", "author", "date", "slug", "status"];

function normalizeSort(
    sortValue: string | undefined,
    directionValue: string | undefined,
): { key: PostsSortKey; direction: PostsSortDirection } {
    const key = SORT_KEYS.includes(sortValue as PostsSortKey)
        ? (sortValue as PostsSortKey)
        : "date";

    const defaultDirection: PostsSortDirection =
        key === "date" ? "desc" : "asc";

    const direction: PostsSortDirection =
        directionValue === "asc" || directionValue === "desc"
            ? directionValue
            : defaultDirection;

    return { key, direction };
}

const POSTS_PER_PAGE = 20;

export default async function AdminPostsPage({
    searchParams,
}: {
    searchParams: Promise<{
        q?: string;
        status?: string;
        sort?: string;
        dir?: string;
        page?: string;
    }>;
}) {
    const params = (await searchParams) || {};
    const query = (params.q || "").toLowerCase().trim();
    const statusFilter = params.status || "all";
    const sort = normalizeSort(params.sort, params.dir);
    const requestedPage = Number.parseInt(params.page || "1", 10);

    const settings = await getSiteSettings();
    const tz = settings?.timezone ?? "Europe/Minsk";
    const locale = (settings?.adminLocale ?? "ru") as "ru" | "en";
    const dateOpts = {
        day: "numeric" as const,
        month: "numeric" as const,
        year: "numeric" as const,
    };

    const allPosts = await getPosts(sort.key, sort.direction);

    const totalCount = allPosts.length;
    const publishedCount = allPosts.filter(
        (p) =>
            (p.post_status || (p.publishedAt ? "published" : "draft")) ===
            "published",
    ).length;
    const draftCount = totalCount - publishedCount;

    const archivedCount = allPosts.filter(
        (p) =>
            (p.post_status || (p.publishedAt ? "published" : "draft")) ===
            "archived",
    ).length;

    let posts = allPosts;
    if (query) {
        posts = posts.filter((p) => {
            const title = (p.title || "").toLowerCase();
            const slug = (p.slug || "").toLowerCase();
            return title.includes(query) || slug.includes(query);
        });
    }
    if (statusFilter !== "all") {
        posts = posts.filter((p) => {
            const status =
                p.post_status || (p.publishedAt ? "published" : "draft");
            return status === statusFilter;
        });
    }

    const filteredCount = posts.length;
    const totalPages = Math.max(1, Math.ceil(filteredCount / POSTS_PER_PAGE));
    const currentPage = Math.min(
        Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
        totalPages,
    );
    const startIndex = (currentPage - 1) * POSTS_PER_PAGE;
    const endIndex = Math.min(startIndex + POSTS_PER_PAGE, filteredCount);
    const paginatedPosts = posts.slice(startIndex, endIndex);

    const buildQueryString = (overrides: {
        q?: string;
        status?: string;
        sort?: string;
        dir?: string;
        page?: number;
    }) => {
        const sp = new URLSearchParams();
        const q = (overrides.q ?? query) ? (overrides.q ?? params.q) : "";
        const status = overrides.status ?? statusFilter;
        const sortKey = overrides.sort ?? sort.key;
        const sortDir = overrides.dir ?? sort.direction;
        const page = overrides.page;

        if (q) sp.set("q", q);
        if (status && status !== "all") sp.set("status", status);
        sp.set("sort", sortKey);
        sp.set("dir", sortDir);
        if (page && page > 1) sp.set("page", String(page));

        return sp.toString();
    };

    const buildSortHref = (key: PostsSortKey) => {
        const nextDirection: PostsSortDirection =
            sort.key === key && sort.direction === "asc" ? "desc" : "asc";

        return `/admin/posts?${buildQueryString({
            sort: key,
            dir: nextDirection,
            page: 1,
        })}`;
    };

    return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-(--bg-primary)">
            {/* ==================== ХЕДЕР ==================== */}
            <header className="shrink-0 bg-(--bg-card) border-b border-(--border)">
                <div className="min-h-14 sm:h-20 flex items-center px-3 sm:px-6 max-w-6xl mx-auto w-full py-2 sm:py-0">
                    <div className="flex items-center justify-between gap-2 sm:gap-3 w-full min-w-0">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <Link
                                href="/admin"
                                className="text-(--text-muted) hover:text-(--text-primary) transition-colors shrink-0 p-1"
                                aria-label="Назад"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                            <div className="w-9 h-9 sm:w-12 sm:h-12 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4 sm:w-6 sm:h-6 text-(--accent)" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-sm sm:text-xl font-bold text-(--text-primary) truncate">
                                    Посты
                                </h1>
                                <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                                    Управление статьями
                                </p>
                            </div>
                        </div>

                        <Link
                            href="/admin/posts/new"
                            className="px-3 sm:px-5 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) flex items-center gap-1.5 sm:gap-2 shadow-sm hover:shadow transition-all font-medium text-xs sm:text-sm shrink-0"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Создать</span>
                        </Link>
                    </div>
                </div>
            </header>

            <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-8">
                <div className="max-w-6xl mx-auto w-full">
                    {/* Статистика: 3 карточки в ряд на мобилке */}
                    <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
                        <div className="bg-(--bg-card) rounded-xl border border-(--border) p-2.5 sm:p-4 shadow-sm">
                            <div className="flex items-center justify-between gap-1">
                                <div className="min-w-0">
                                    <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                                        Всего
                                    </p>
                                    <p className="text-lg sm:text-2xl font-bold text-(--text-primary) mt-0.5">
                                        {totalCount}
                                    </p>
                                </div>
                                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                                    <FileText className="w-4 h-4 sm:w-5 sm:h-5 text-(--accent)" />
                                </div>
                            </div>
                        </div>

                        <div className="bg-(--bg-card) rounded-xl border border-(--border) p-2.5 sm:p-4 shadow-sm">
                            <div className="flex items-center justify-between gap-1">
                                <div className="min-w-0">
                                    <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                                        Опубл.
                                    </p>
                                    <p className="text-lg sm:text-2xl font-bold text-(--accent) mt-0.5">
                                        {publishedCount}
                                    </p>
                                </div>
                                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-(--accent)" />
                                </div>
                            </div>
                        </div>

                        <div className="bg-(--bg-card) rounded-xl border border-(--border) p-2.5 sm:p-4 shadow-sm">
                            <div className="flex items-center justify-between gap-1">
                                <div className="min-w-0">
                                    <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                                        Черновики
                                    </p>
                                    <p className="text-lg sm:text-2xl font-bold text-yellow-500 mt-0.5">
                                        {draftCount}
                                    </p>
                                </div>
                                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-yellow-500/10 rounded-lg flex items-center justify-center shrink-0">
                                    <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Фильтры и поиск */}
                    <div className="bg-(--bg-card) rounded-xl border border-(--border) p-3 sm:p-4 shadow-sm mb-4 sm:mb-6">
                        <div className="flex flex-col lg:flex-row gap-2 sm:gap-3 items-stretch lg:items-center">
                            <SearchBox
                                initialQuery={params.q || ""}
                                basePath="/admin/posts"
                                preserve={{
                                    status: statusFilter,
                                    sort: sort.key,
                                    dir: sort.direction,
                                }}
                                placeholder="Поиск по заголовку или slug..."
                                className="flex-1"
                            />

                            <div className="flex items-center gap-1 bg-(--bg-secondary) rounded-lg p-1 overflow-x-auto no-scrollbar w-full lg:w-auto shrink-0">
                                {[
                                    {
                                        key: "all",
                                        label: "Все",
                                        count: totalCount,
                                    },
                                    {
                                        key: "published",
                                        label: "Опубл.",
                                        count: publishedCount,
                                    },
                                    {
                                        key: "draft",
                                        label: "Черновики",
                                        count: draftCount,
                                    },
                                    {
                                        key: "archived",
                                        label: "Архив",
                                        count: archivedCount,
                                    },
                                ].map((tab) => {
                                    const isActive = statusFilter === tab.key;
                                    const href = `/admin/posts?${buildQueryString(
                                        {
                                            status:
                                                tab.key === "all"
                                                    ? ""
                                                    : tab.key,
                                            page: 1,
                                        },
                                    )}`;
                                    return (
                                        <Link
                                            key={tab.key}
                                            href={href}
                                            className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors flex items-center gap-1 sm:gap-1.5 whitespace-nowrap ${
                                                isActive
                                                    ? "bg-(--bg-card) text-(--accent) shadow-sm"
                                                    : "text-(--text-secondary) hover:text-(--text-primary)"
                                            }`}
                                        >
                                            {tab.label}
                                            <span
                                                className={`text-[10px] sm:text-xs px-1.5 py-0.5 rounded-full ${
                                                    isActive
                                                        ? "bg-(--accent-dim) text-(--accent)"
                                                        : "bg-(--bg-card) text-(--text-muted)"
                                                }`}
                                            >
                                                {tab.count}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {paginatedPosts.length === 0 ? (
                        <div className="bg-(--bg-card) rounded-xl border border-dashed border-(--border) p-8 sm:p-12 text-center">
                            <div className="w-16 h-16 bg-(--bg-secondary) rounded-full flex items-center justify-center mx-auto mb-4">
                                <FileText className="w-8 h-8 text-(--text-muted)" />
                            </div>
                            <h3 className="text-lg font-semibold text-(--text-primary) mb-1">
                                {query || statusFilter !== "all"
                                    ? "Ничего не найдено"
                                    : "Постов пока нет"}
                            </h3>
                            <p className="text-sm text-(--text-secondary) mb-4">
                                {query || statusFilter !== "all"
                                    ? "Попробуйте изменить фильтры или поисковый запрос"
                                    : "Создайте первый пост, чтобы он появился здесь"}
                            </p>
                            {!query && statusFilter === "all" && (
                                <Link
                                    href="/admin/posts/new"
                                    className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) transition-colors font-medium"
                                >
                                    <Plus className="w-4 h-4" />
                                    Создать пост
                                </Link>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* Карточки — < md */}
                            <div className="md:hidden space-y-2.5">
                                {paginatedPosts.map((post) => {
                                    const postId =
                                        post.documentId || String(post.id);
                                    const slug = post.slug || postId;
                                    const status =
                                        post.post_status ||
                                        (post.publishedAt
                                            ? "published"
                                            : "draft");
                                    const author = getAuthorInfo(post);
                                    const categories = (post.categories || [])
                                        .map((c) => c.name)
                                        .filter(Boolean);

                                    return (
                                        <div
                                            key={postId}
                                            className="bg-(--bg-card) rounded-xl border border-(--border) p-3 space-y-2.5"
                                        >
                                            <div className="flex gap-2.5">
                                                <div className="w-14 h-14 rounded-lg overflow-hidden bg-(--bg-secondary) flex items-center justify-center shrink-0">
                                                    {post.featuredImage?.url ? (
                                                        <Image
                                                            src={
                                                                post
                                                                    .featuredImage
                                                                    .url
                                                            }
                                                            alt={
                                                                post.title || ""
                                                            }
                                                            width={56}
                                                            height={56}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <ImageIcon className="w-5 h-5 text-(--text-muted)" />
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <Link
                                                        href={`/admin/posts/${postId}`}
                                                        className="text-sm font-semibold text-(--text-primary) hover:text-(--accent) transition-colors line-clamp-2"
                                                    >
                                                        {post.title ||
                                                            "Без названия"}
                                                    </Link>
                                                    {post.excerpt && (
                                                        <p className="text-xs text-(--text-muted) line-clamp-2 mt-0.5">
                                                            {post.excerpt}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <Link
                                                href={`/blog/${slug}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="block"
                                            >
                                                <code className="text-[11px] text-(--text-muted) font-mono bg-(--bg-secondary) px-2 py-0.5 rounded block truncate">
                                                    /{slug}
                                                </code>
                                            </Link>

                                            {categories.length > 0 && (
                                                <div className="flex flex-wrap gap-1">
                                                    {categories.map(
                                                        (cat: string) => (
                                                            <span
                                                                key={cat}
                                                                className="inline-flex items-center gap-1 text-[11px] bg-(--accent-dim) text-(--accent) px-1.5 py-0.5 rounded-full"
                                                            >
                                                                <Tag className="w-2.5 h-2.5" />
                                                                {cat}
                                                            </span>
                                                        ),
                                                    )}
                                                </div>
                                            )}

                                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-(--text-secondary)">
                                                {author && (
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <div className="w-5 h-5 rounded-full overflow-hidden bg-(--bg-secondary) flex items-center justify-center shrink-0">
                                                            {author.avatarUrl ? (
                                                                <Image
                                                                    src={
                                                                        author.avatarUrl
                                                                    }
                                                                    alt={
                                                                        author.name
                                                                    }
                                                                    width={20}
                                                                    height={20}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <User className="w-2.5 h-2.5 text-(--text-muted)" />
                                                            )}
                                                        </div>
                                                        <span className="truncate">
                                                            {author.name}
                                                        </span>
                                                    </div>
                                                )}
                                                <span className="whitespace-nowrap">
                                                    {formatDate(
                                                        post.publishedAt ||
                                                            post.createdAt,
                                                        tz,
                                                        locale,
                                                        dateOpts,
                                                    )}
                                                </span>
                                                <span
                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-medium ${
                                                        status === "published"
                                                            ? "bg-(--accent-dim) text-(--accent)"
                                                            : status ===
                                                                "archived"
                                                              ? "bg-(--bg-secondary) text-(--text-muted)"
                                                              : "bg-yellow-500/10 text-yellow-500"
                                                    }`}
                                                >
                                                    {status === "published" ? (
                                                        <CheckCircle2 className="w-2.5 h-2.5" />
                                                    ) : (
                                                        <Clock className="w-2.5 h-2.5" />
                                                    )}
                                                    {status === "published"
                                                        ? "Опубликован"
                                                        : status === "archived"
                                                          ? "Архив"
                                                          : "Черновик"}
                                                </span>
                                            </div>

                                            {/* Действия — крупные кнопки */}
                                            {(post.canEdit ||
                                                post.canManage) && (
                                                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-(--border)">
                                                    {post.canEdit && (
                                                        <EditPostButton
                                                            postId={postId}
                                                        />
                                                    )}

                                                    {post.canManage && (
                                                        <StatusToggleButton
                                                            postId={postId}
                                                            currentStatus={
                                                                status
                                                            }
                                                        />
                                                    )}

                                                    {post.canManage && (
                                                        <DeletePostButton
                                                            postId={postId}
                                                            postTitle={
                                                                post.title
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Таблица — ≥ md */}
                            <div className="hidden md:block bg-(--bg-card) rounded-xl shadow-sm border border-(--border) overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[960px] table-fixed">
                                        <colgroup>
                                            <col style={{ width: "7%" }} />
                                            <col />
                                            <col style={{ width: "16%" }} />
                                            <col style={{ width: "12%" }} />
                                            <col style={{ width: "10%" }} />
                                            <col style={{ width: "14%" }} />
                                            <col style={{ width: "12%" }} />
                                            <col style={{ width: "10%" }} />
                                        </colgroup>
                                        <thead className="bg-(--bg-secondary) border-b border-(--border)">
                                            <tr>
                                                <th className="text-center px-2 py-3 text-xs font-medium text-(--text-muted) uppercase tracking-wider">
                                                    Превью
                                                </th>
                                                <th className="text-left px-3 py-3">
                                                    <Link
                                                        href={buildSortHref(
                                                            "title",
                                                        )}
                                                        className="text-xs font-medium text-(--text-muted) uppercase tracking-wider transition-colors hover:text-(--accent)"
                                                    >
                                                        Заголовок
                                                        {sort.key === "title" &&
                                                            (sort.direction ===
                                                            "asc"
                                                                ? " ↑"
                                                                : " ↓")}
                                                    </Link>
                                                </th>
                                                <th className="text-left px-3 py-3">
                                                    <Link
                                                        href={buildSortHref(
                                                            "slug",
                                                        )}
                                                        className="text-xs font-medium text-(--text-muted) uppercase tracking-wider transition-colors hover:text-(--accent)"
                                                    >
                                                        Slug
                                                        {sort.key === "slug" &&
                                                            (sort.direction ===
                                                            "asc"
                                                                ? " ↑"
                                                                : " ↓")}
                                                    </Link>
                                                </th>
                                                <th className="text-left px-3 py-3 text-xs font-medium text-(--text-muted) uppercase tracking-wider">
                                                    Категории
                                                </th>
                                                <th className="text-left px-3 py-3">
                                                    <Link
                                                        href={buildSortHref(
                                                            "date",
                                                        )}
                                                        className="text-xs font-medium text-(--text-muted) uppercase tracking-wider transition-colors hover:text-(--accent)"
                                                    >
                                                        Дата
                                                        {sort.key === "date" &&
                                                            (sort.direction ===
                                                            "asc"
                                                                ? " ↑"
                                                                : " ↓")}
                                                    </Link>
                                                </th>
                                                <th className="text-left px-3 py-3">
                                                    <Link
                                                        href={buildSortHref(
                                                            "author",
                                                        )}
                                                        className="text-xs font-medium text-(--text-muted) uppercase tracking-wider transition-colors hover:text-(--accent)"
                                                    >
                                                        Автор
                                                        {sort.key ===
                                                            "author" &&
                                                            (sort.direction ===
                                                            "asc"
                                                                ? " ↑"
                                                                : " ↓")}
                                                    </Link>
                                                </th>
                                                <th className="text-left px-3 py-3">
                                                    <Link
                                                        href={buildSortHref(
                                                            "status",
                                                        )}
                                                        className="text-xs font-medium text-(--text-muted) uppercase tracking-wider transition-colors hover:text-(--accent)"
                                                    >
                                                        Статус
                                                        {sort.key ===
                                                            "status" &&
                                                            (sort.direction ===
                                                            "asc"
                                                                ? " ↑"
                                                                : " ↓")}
                                                    </Link>
                                                </th>
                                                <th className="text-right px-3 py-3 text-xs font-medium text-(--text-muted) uppercase tracking-wider">
                                                    Действия
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-(--border)">
                                            {paginatedPosts.map((post) => {
                                                const postId =
                                                    post.documentId ||
                                                    String(post.id);
                                                const slug =
                                                    post.slug || postId;
                                                const status =
                                                    post.post_status ||
                                                    (post.publishedAt
                                                        ? "published"
                                                        : "draft");
                                                const categories = (
                                                    post.categories || []
                                                )
                                                    .map((c) => c.name)
                                                    .filter(Boolean);

                                                return (
                                                    <tr
                                                        key={postId}
                                                        className="hover:bg-(--bg-secondary)/50 transition-colors group"
                                                    >
                                                        <td className="px-2 py-3 align-middle">
                                                            <div className="w-10 h-10 mx-auto rounded-lg overflow-hidden bg-(--bg-secondary) flex items-center justify-center">
                                                                {post
                                                                    .featuredImage
                                                                    ?.url ? (
                                                                    <Image
                                                                        src={
                                                                            post
                                                                                .featuredImage
                                                                                .url
                                                                        }
                                                                        alt={
                                                                            post.title ||
                                                                            ""
                                                                        }
                                                                        width={
                                                                            40
                                                                        }
                                                                        height={
                                                                            40
                                                                        }
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <ImageIcon className="w-4 h-4 text-(--text-muted)" />
                                                                )}
                                                            </div>
                                                        </td>

                                                        <td className="px-3 py-3 align-middle overflow-hidden">
                                                            <Link
                                                                href={`/admin/posts/${postId}`}
                                                                className="text-sm font-medium text-(--text-primary) hover:text-(--accent) transition-colors block truncate"
                                                                title={
                                                                    post.title ||
                                                                    "Без названия"
                                                                }
                                                            >
                                                                {post.title ||
                                                                    "Без названия"}
                                                            </Link>
                                                            {post.excerpt && (
                                                                <p className="text-xs text-(--text-muted) truncate mt-0.5">
                                                                    {
                                                                        post.excerpt
                                                                    }
                                                                </p>
                                                            )}
                                                        </td>

                                                        <td className="px-3 py-3 align-middle overflow-hidden">
                                                            <Link
                                                                href={`/blog/${slug}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="group/slug block"
                                                                title={`/${slug}`}
                                                            >
                                                                <code className="text-xs text-(--text-muted) font-mono bg-(--bg-secondary) px-2 py-0.5 rounded transition-colors group-hover/slug:text-(--accent) group-hover/slug:bg-(--accent-dim) block truncate">
                                                                    /{slug}
                                                                </code>
                                                            </Link>
                                                        </td>

                                                        <td className="px-3 py-3 align-middle overflow-hidden">
                                                            {categories.length >
                                                            0 ? (
                                                                <div className="flex items-center gap-1 min-w-0">
                                                                    <span className="inline-flex items-center gap-1 text-xs bg-(--accent-dim) text-(--accent) px-2 py-0.5 rounded-full max-w-full min-w-0">
                                                                        <Tag className="w-3 h-3 shrink-0" />
                                                                        <span className="truncate">
                                                                            {
                                                                                categories[0]
                                                                            }
                                                                        </span>
                                                                    </span>
                                                                    {categories.length >
                                                                        1 && (
                                                                        <span className="text-xs text-(--text-muted) shrink-0">
                                                                            +
                                                                            {categories.length -
                                                                                1}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-(--text-muted)">
                                                                    —
                                                                </span>
                                                            )}
                                                        </td>

                                                        <td className="px-3 py-3 align-middle overflow-hidden">
                                                            <span className="text-xs text-(--text-secondary) truncate block whitespace-nowrap">
                                                                {formatDate(
                                                                    post.publishedAt ||
                                                                        post.createdAt,
                                                                    tz,
                                                                    locale,
                                                                    dateOpts,
                                                                )}
                                                            </span>
                                                        </td>

                                                        <td className="px-3 py-3 align-middle overflow-hidden">
                                                            {(() => {
                                                                const author =
                                                                    getAuthorInfo(
                                                                        post,
                                                                    );
                                                                if (!author) {
                                                                    return (
                                                                        <span className="text-xs text-(--text-muted)">
                                                                            —
                                                                        </span>
                                                                    );
                                                                }
                                                                return (
                                                                    <div className="flex items-center gap-2 min-w-0">
                                                                        <div className="w-7 h-7 rounded-full overflow-hidden bg-(--bg-secondary) flex items-center justify-center shrink-0">
                                                                            {author.avatarUrl ? (
                                                                                <Image
                                                                                    src={
                                                                                        author.avatarUrl
                                                                                    }
                                                                                    alt={
                                                                                        author.name
                                                                                    }
                                                                                    width={
                                                                                        28
                                                                                    }
                                                                                    height={
                                                                                        28
                                                                                    }
                                                                                    className="w-full h-full object-cover"
                                                                                />
                                                                            ) : (
                                                                                <User className="w-3.5 h-3.5 text-(--text-muted)" />
                                                                            )}
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <p
                                                                                className="text-xs font-medium text-(--text-primary) truncate"
                                                                                title={
                                                                                    author.name
                                                                                }
                                                                            >
                                                                                {
                                                                                    author.name
                                                                                }
                                                                            </p>
                                                                            {author.username &&
                                                                                author.username !==
                                                                                    author.name && (
                                                                                    <p className="text-[10px] text-(--text-muted) truncate">
                                                                                        @
                                                                                        {
                                                                                            author.username
                                                                                        }
                                                                                    </p>
                                                                                )}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()}
                                                        </td>

                                                        <td className="px-3 py-3 align-middle overflow-hidden">
                                                            <span
                                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${
                                                                    status ===
                                                                    "published"
                                                                        ? "bg-(--accent-dim) text-(--accent)"
                                                                        : status ===
                                                                            "archived"
                                                                          ? "bg-(--bg-secondary) text-(--text-muted)"
                                                                          : "bg-yellow-500/10 text-yellow-500"
                                                                }`}
                                                            >
                                                                {status ===
                                                                "published" ? (
                                                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                                                ) : (
                                                                    <Clock className="w-3 h-3 shrink-0" />
                                                                )}
                                                                <span className="hidden xl:inline">
                                                                    {status ===
                                                                    "published"
                                                                        ? "Опубликован"
                                                                        : status ===
                                                                            "archived"
                                                                          ? "Архив"
                                                                          : "Черновик"}
                                                                </span>
                                                            </span>
                                                        </td>

                                                        <td className="px-3 py-3 align-middle">
                                                            <div className="flex items-center justify-end gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                                                                {post.canEdit && (
                                                                    <EditPostButton
                                                                        postId={
                                                                            postId
                                                                        }
                                                                    />
                                                                )}

                                                                {post.canManage && (
                                                                    <StatusToggleButton
                                                                        postId={
                                                                            postId
                                                                        }
                                                                        currentStatus={
                                                                            status
                                                                        }
                                                                    />
                                                                )}

                                                                {post.canManage && (
                                                                    <DeletePostButton
                                                                        postId={
                                                                            postId
                                                                        }
                                                                        postTitle={
                                                                            post.title
                                                                        }
                                                                    />
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}

                    {filteredCount > 0 && (
                        <div className="mt-6 border-t border-(--border) pt-5 sm:pt-6">
                            <div className="mb-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
                                <p className="text-center text-xs text-(--text-muted) sm:text-left sm:text-sm">
                                    Показаны{" "}
                                    <span className="font-semibold text-(--text-primary) tabular-nums">
                                        {startIndex + 1}–{endIndex}
                                    </span>
                                    <span> из </span>
                                    <span className="font-semibold text-(--text-primary) tabular-nums">
                                        {filteredCount}
                                    </span>
                                    <span>
                                        {" "}
                                        {filteredCount === 1
                                            ? "поста"
                                            : "постов"}
                                    </span>
                                </p>

                                {totalPages > 1 && (
                                    <p className="text-xs text-(--text-muted) sm:text-sm">
                                        Страница{" "}
                                        <span className="font-semibold text-(--text-primary) tabular-nums">
                                            {currentPage}
                                        </span>{" "}
                                        из{" "}
                                        <span className="font-semibold text-(--text-primary) tabular-nums">
                                            {totalPages}
                                        </span>
                                    </p>
                                )}
                            </div>

                            {totalPages > 1 && (
                                <div className="flex w-full justify-center">
                                    <PostsPagination
                                        currentPage={currentPage}
                                        totalPages={totalPages}
                                        query={params.q || ""}
                                        status={statusFilter}
                                        sort={sort.key}
                                        dir={sort.direction}
                                        totalItems={filteredCount}
                                        itemsPerPage={POSTS_PER_PAGE}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

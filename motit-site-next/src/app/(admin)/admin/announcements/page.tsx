import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { AnnouncementsPagination } from "./AnnouncementsPagination";

const ANNOUNCEMENTS_PER_PAGE = 10;

const AUDIENCE_LABELS: Record<string, string> = {
  all: "Все пользователи",
  admin: "Администраторы",
  worker: "Сотрудники",
  client: "Клиенты",
  statistics: "Статистика",
};

function formatAudience(audience: string) {
  if (audience === "all") {
    return AUDIENCE_LABELS.all;
  }

  return audience
    .split(",")
    .map((item) => AUDIENCE_LABELS[item] ?? item)
    .join(", ");
}

export default async function AnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = (await searchParams) || {};
  const requestedPage = Number.parseInt(params.page || "1", 10);

  const user = await getCurrentUser();

  if (!user) {
    redirect("/login?from=/admin/announcements");
  }

  if (user.role !== "admin") {
    redirect("/admin");
  }

  const allAnnouncements = await prisma.announcements.findMany({
    orderBy: {
      created_at: "desc",
    },
    include: {
      created_by: {
        select: {
          username: true,
          full_name: true,
        },
      },
    },
    take: 1000,
  });

  const totalCount = allAnnouncements.length;
  const totalPages = Math.max(
    1,
    Math.ceil(totalCount / ANNOUNCEMENTS_PER_PAGE),
  );
  const currentPage = Math.min(
    Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
    totalPages,
  );
  const startIndex = (currentPage - 1) * ANNOUNCEMENTS_PER_PAGE;
  const endIndex = Math.min(
    startIndex + ANNOUNCEMENTS_PER_PAGE,
    totalCount,
  );
  const paginatedAnnouncements = allAnnouncements.slice(
    startIndex,
    endIndex,
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-(--bg-primary)">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-(--text-primary)">
            Оповещения
          </h1>

          <Link
            href="/admin/announcements/new"
            className="px-3 sm:px-5 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) flex items-center gap-1.5 sm:gap-2 shadow-sm hover:shadow transition-all font-medium text-xs sm:text-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Создать</span>
          </Link>
        </div>

        <div className="mt-6 space-y-3">
          {paginatedAnnouncements.length === 0 ? (
            <div className="rounded-xl border border-(--border) bg-(--bg-card) p-6 text-center">
              <p className="text-sm text-(--text-secondary)">
                Объявлений пока нет.
              </p>
            </div>
          ) : (
            paginatedAnnouncements.map((announcement) => (
              <div
                key={announcement.id}
                className="rounded-xl border border-(--border) bg-(--bg-card) p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="font-medium text-(--text-primary)">
                      {announcement.title}
                    </h2>

                    <p className="mt-1 text-sm text-(--text-secondary) whitespace-pre-line">
                      {announcement.message}
                    </p>
                  </div>

                  <span className="shrink-0 max-w-[50%] rounded-full bg-(--accent-dim) px-3 py-1 text-xs text-(--accent) text-right">
                    {formatAudience(announcement.audience)}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 text-xs text-(--text-muted)">
                  <span className="min-w-0 truncate">
                    {announcement.created_by?.full_name ||
                      announcement.created_by?.username ||
                      "Система"}
                  </span>

                  <span className="shrink-0">
                    {new Date(announcement.created_at).toLocaleString("ru-RU")}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {totalCount > 0 && (
          <div className="mt-6 border-t border-(--border) pt-5 sm:pt-6">
            <div className="mb-4 flex flex-col items-center justify-between gap-2 sm:flex-row">
              <p className="text-center text-xs text-(--text-muted) sm:text-left sm:text-sm">
                Показаны{" "}
                <span className="font-semibold text-(--text-primary) tabular-nums">
                  {startIndex + 1}–{endIndex}
                </span>
                <span> из </span>
                <span className="font-semibold text-(--text-primary) tabular-nums">
                  {totalCount}
                </span>
                <span>
                  {" "}
                  {totalCount === 1 ? "оповещения" : "оповещений"}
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
                <AnnouncementsPagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
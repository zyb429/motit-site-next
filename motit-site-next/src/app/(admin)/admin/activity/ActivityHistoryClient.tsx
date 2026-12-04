"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Activity,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Pencil,
  Trash2,
  UserCog,
  MessageSquare,
  Clock,
  User,
} from "lucide-react";

type ActivityItem = {
  uuid: string;
  action: string;
  target_type: string;
  target_id: string | number | null;
  created_at: string;
  meta: unknown;
  actor?: {
    full_name?: string | null;
    username?: string | null;
  } | null;
};

type ActivityHistoryClientProps = {
  initialTargetType?: string;
  initialAction?: string;
  initialPage?: number;
};

const PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/* ---------- Словари ---------- */

const ACTION_LABELS: Record<string, string> = {
  create: "Создание",
  update: "Изменение",
  delete: "Удаление",
  status_change: "Смена статуса",
  assign: "Назначение",
  comment: "Комментарий",
};

const ACTION_VERBS: Record<string, string> = {
  create: "создал(а)",
  update: "изменил(а)",
  delete: "удалил(а)",
  status_change: "сменил(а) статус",
  assign: "назначил(а)",
  comment: "оставил(а) комментарий",
};

const ACTION_ICONS: Record<string, typeof Activity> = {
  create: CheckCircle2,
  update: Pencil,
  delete: Trash2,
  status_change: Activity,
  assign: UserCog,
  comment: MessageSquare,
};

const TARGET_LABELS: Record<string, string> = {
  ticket: "Заявка",
  post: "Пост",
  announcement: "Оповещение",
};

const TARGET_ACCUSATIVE: Record<string, string> = {
  ticket: "заявку",
  post: "пост",
  announcement: "оповещение",
};

const TARGET_ROUTES: Record<string, (id: string | number) => string> = {
  ticket: (id) => `/admin/tickets/${id}`,
  post: (id) => `/admin/posts/${id}`,
  announcement: (id) => `/admin/announcements/${id}`,
};

const ACTION_STYLES: Record<
  string,
  { badge: string; icon: string }
> = {
  create: {
    badge: "bg-(--accent-dim) text-(--accent)",
    icon: "bg-(--accent-dim) text-(--accent)",
  },
  update: {
    badge: "bg-yellow-500/10 text-yellow-500",
    icon: "bg-yellow-500/10 text-yellow-500",
  },
  delete: {
    badge: "bg-red-500/10 text-red-500",
    icon: "bg-red-500/10 text-red-500",
  },
  status_change: {
    badge: "bg-blue-500/10 text-blue-500",
    icon: "bg-blue-500/10 text-blue-500",
  },
  assign: {
    badge: "bg-purple-500/10 text-purple-500",
    icon: "bg-purple-500/10 text-purple-500",
  },
  comment: {
    badge: "bg-(--bg-secondary) text-(--text-secondary)",
    icon: "bg-(--bg-secondary) text-(--text-secondary)",
  },
};

const DEFAULT_ACTION_STYLE = {
  badge: "bg-(--bg-secondary) text-(--text-secondary)",
  icon: "bg-(--bg-secondary) text-(--text-secondary)",
};

/* ---------- Утилиты ---------- */

function relativeTime(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return "только что";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} мин назад`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs} ч назад`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} дн назад`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} мес назад`;
  return `${Math.floor(months / 12)} г назад`;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

function dayLabel(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today.getTime() - target.getTime()) / 86_400_000);

  if (diffDays === 0) return "Сегодня";
  if (diffDays === 1) return "Вчера";
  if (diffDays < 7) {
    return date.toLocaleDateString("ru-RU", { weekday: "long" });
  }
  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

function truncate(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function formatMeta(meta: unknown): { short: string; full: string } | null {
  if (!meta || typeof meta !== "object") return null;
  const entries = Object.entries(meta as Record<string, unknown>).filter(
    ([, v]) => v !== null && v !== undefined && v !== "",
  );
  if (entries.length === 0) return null;

  const full = entries
    .map(([k, v]) => {
      let value: string;
      if (Array.isArray(v)) value = v.map(String).join(", ");
      else if (typeof v === "object") {
        try {
          value = JSON.stringify(v);
        } catch {
          value = String(v);
        }
      } else value = String(v);
      return `${k}: ${value}`;
    })
    .join(" · ");

  return { short: truncate(full), full };
}

function buildQuery(params: {
  page: number;
  targetType: string;
  action: string;
}): string {
  const search = new URLSearchParams({
    page: String(params.page),
    pageSize: String(Math.min(PAGE_SIZE, MAX_PAGE_SIZE)),
  });
  if (params.targetType) search.set("targetType", params.targetType);
  if (params.action) search.set("action", params.action);
  return search.toString();
}

/* ---------- Компонент ---------- */

export function ActivityHistoryClient({
  initialTargetType = "",
  initialAction = "",
  initialPage = 1,
}: ActivityHistoryClientProps = {}) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [totalPages, setTotalPages] = useState(1);
  const [targetType, setTargetType] = useState(initialTargetType);
  const [action, setAction] = useState(initialAction);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const query = buildQuery({ page, targetType, action });
    const url = `${window.location.pathname}?${query}`;
    window.history.replaceState(null, "", url);
  }, [page, targetType, action]);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setError(null);

      const query = buildQuery({ page, targetType, action });

      try {
        const response = await fetch(`/api/activity?${query}`, {
          signal: controller.signal,
        });

        if (response.status === 401) {
          window.location.href = "/login?from=/admin/activity";
          return;
        }
        if (response.status === 403) {
          window.location.href = "/admin";
          return;
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status} ${response.statusText}`);
        }

        const text = await response.text();
        if (!text) {
          setItems([]);
          setTotalPages(1);
          return;
        }

        const result = JSON.parse(text);
        setItems(result.data ?? []);
        setTotalPages(result.meta?.totalPages ?? 1);

        const serverPage = result.meta?.page;
        if (typeof serverPage === "number" && serverPage !== page) {
          setPage(serverPage);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error("Failed to load activity:", err);
        setError("Не удалось загрузить историю активности");
        setItems([]);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    };

    load();
    isFirstRender.current = false;

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, targetType, action]);

  const hasFilters = useMemo(
    () => Boolean(targetType || action),
    [targetType, action],
  );

  const resetFilters = () => {
    setTargetType("");
    setAction("");
    setPage(1);
  };

  const grouped = useMemo(() => {
    const groups: { key: string; label: string; items: ActivityItem[] }[] = [];
    for (const item of items) {
      const d = new Date(item.created_at);
      const key = dayKey(d);
      let group = groups[groups.length - 1];
      if (!group || group.key !== key) {
        group = { key, label: dayLabel(d), items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [items]);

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
                <Activity className="w-4 h-4 sm:w-6 sm:h-6 text-(--accent)" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-xl font-bold text-(--text-primary) truncate">
                  История активности
                </h1>
                <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                  Все действия пользователей и системы
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="max-w-6xl mx-auto w-full">
          {/* Статистика: 3 карточки */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
            <div className="bg-(--bg-card) rounded-xl border border-(--border) p-2.5 sm:p-4 shadow-sm">
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                    Всего
                  </p>
                  <p className="text-lg sm:text-2xl font-bold text-(--text-primary) mt-0.5">
                    {isLoading ? "—" : items.length}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 sm:w-5 sm:h-5 text-(--accent)" />
                </div>
              </div>
            </div>

            <div className="bg-(--bg-card) rounded-xl border border-(--border) p-2.5 sm:p-4 shadow-sm">
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                    Страница
                  </p>
                  <p className="text-lg sm:text-2xl font-bold text-(--accent) mt-0.5">
                    {page}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-(--accent-dim) rounded-lg flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-(--accent)" />
                </div>
              </div>
            </div>

            <div className="bg-(--bg-card) rounded-xl border border-(--border) p-2.5 sm:p-4 shadow-sm">
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <p className="text-[10px] sm:text-sm text-(--text-secondary) truncate">
                    Всего стр.
                  </p>
                  <p className="text-lg sm:text-2xl font-bold text-yellow-500 mt-0.5">
                    {totalPages}
                  </p>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-yellow-500/10 rounded-lg flex items-center justify-center shrink-0">
                  <FileTextIcon className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-500" />
                </div>
              </div>
            </div>
          </div>

          {/* Фильтры */}
          <div className="bg-(--bg-card) rounded-xl border border-(--border) p-3 sm:p-4 shadow-sm mb-4 sm:mb-6">
            <div className="flex flex-col lg:flex-row gap-2 sm:gap-3 items-stretch lg:items-center">
              <div className="flex-1 min-w-0 relative">
                <Search className="w-4 h-4 text-(--text-muted) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <div className="w-full py-2 pl-10 pr-4 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-muted) text-sm">
                  {hasFilters
                    ? "Фильтры применены — сбросьте, чтобы увидеть всё"
                    : "Фильтры по объекту и действию"}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={targetType}
                  onChange={(e) => {
                    setTargetType(e.target.value);
                    setPage(1);
                  }}
                  className="py-2 px-3 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) focus:border-(--accent) focus:outline-none transition-colors text-sm"
                >
                  <option value="">Все объекты</option>
                  <option value="ticket">Заявки</option>
                  <option value="post">Посты</option>
                  <option value="announcement">Оповещения</option>
                </select>

                <select
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value);
                    setPage(1);
                  }}
                  className="py-2 px-3 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) focus:border-(--accent) focus:outline-none transition-colors text-sm"
                >
                  <option value="">Все действия</option>
                  {Object.entries(ACTION_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-3 py-2 bg-(--bg-secondary) text-(--text-secondary) rounded-lg hover:text-(--text-primary) transition-colors text-sm flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" />
                    Сбросить
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Список */}
          <div
            className="bg-(--bg-card) rounded-xl border border-(--border) shadow-sm overflow-hidden"
            aria-busy={isLoading}
            aria-live="polite"
          >
            {isLoading ? (
              <ul className="divide-y divide-(--border)">
                {Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="p-4 animate-pulse">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-(--bg-secondary) shrink-0" />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="h-4 w-1/3 rounded bg-(--bg-secondary)" />
                        <div className="h-3 w-1/2 rounded bg-(--bg-secondary)" />
                      </div>
                      <div className="h-3 w-16 rounded bg-(--bg-secondary) shrink-0" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : error ? (
              <div className="p-8 sm:p-12 text-center">
                <div className="w-16 h-16 bg-(--bg-secondary) rounded-full flex items-center justify-center mx-auto mb-4">
                  <X className="w-8 h-8 text-red-500" />
                </div>
                <h3 className="text-lg font-semibold text-(--text-primary) mb-1">
                  Ошибка загрузки
                </h3>
                <p className="text-sm text-(--text-secondary)">{error}</p>
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 sm:p-12 text-center">
                <div className="w-16 h-16 bg-(--bg-secondary) rounded-full flex items-center justify-center mx-auto mb-4">
                  <Activity className="w-8 h-8 text-(--text-muted)" />
                </div>
                <h3 className="text-lg font-semibold text-(--text-primary) mb-1">
                  {hasFilters ? "Ничего не найдено" : "Пока нет событий"}
                </h3>
                <p className="text-sm text-(--text-secondary) mb-4">
                  {hasFilters
                    ? "Попробуйте изменить фильтры"
                    : "Здесь будет отображаться история активности"}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) transition-colors font-medium text-sm"
                  >
                    <X className="w-4 h-4" />
                    Сбросить фильтры
                  </button>
                )}
              </div>
            ) : (
              <div>
                {grouped.map((group) => (
                  <section key={group.key}>
                    <h2 className="sticky top-0 z-10 border-b border-(--border) bg-(--bg-secondary) px-4 py-2 text-[10px] sm:text-xs font-medium uppercase tracking-wider text-(--text-muted)">
                      {group.label}
                    </h2>
                    <ul className="divide-y divide-(--border)">
                      {group.items.map((item) => (
                        <ActivityRow key={item.uuid} item={item} />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>

          {/* Пагинация */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
            <p className="text-xs text-(--text-muted)">
              Страница {page} из {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((v) => Math.max(1, v - 1))}
                aria-label="Предыдущая страница"
                className="px-3 py-2 bg-(--bg-card) border border-(--border) rounded-lg text-(--text-primary) hover:border-(--accent) disabled:opacity-50 disabled:hover:border-(--border) transition-colors text-sm flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" />
                Назад
              </button>
              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
                aria-label="Следующая страница"
                className="px-3 py-2 bg-(--bg-card) border border-(--border) rounded-lg text-(--text-primary) hover:border-(--accent) disabled:opacity-50 disabled:hover:border-(--border) transition-colors text-sm flex items-center gap-1.5"
              >
                Вперёд
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ---------- Иконка-заглушка (чтобы не тянуть FileText из набора) ---------- */
function FileTextIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

/* ---------- Строка события ---------- */

function ActivityRow({ item }: { item: ActivityItem }) {
  const actor = item.actor?.full_name || item.actor?.username || "Система";
  const actionVerb = ACTION_VERBS[item.action] ?? item.action;
  const actionLabel = ACTION_LABELS[item.action] ?? item.action;
  const targetLabel = TARGET_LABELS[item.target_type] ?? item.target_type;
  const targetAccusative =
    TARGET_ACCUSATIVE[item.target_type] ?? item.target_type;
  const styles = ACTION_STYLES[item.action] ?? DEFAULT_ACTION_STYLE;
  const Icon = ACTION_ICONS[item.action] ?? Activity;
  const meta = formatMeta(item.meta);

  const routeFn = TARGET_ROUTES[item.target_type];
  const targetHref =
    routeFn && item.target_id != null ? routeFn(item.target_id) : null;

  return (
    <li className="p-3 sm:p-4 hover:bg-(--bg-secondary)/50 transition-colors">
      <div className="flex items-start gap-3">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${styles.icon}`}
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-medium text-(--text-primary)">
              {actor}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] sm:text-xs font-medium ${styles.badge}`}
            >
              {actionLabel}
            </span>
            {targetHref ? (
              <Link
                href={targetHref}
                className="font-medium text-(--accent) hover:underline underline-offset-2"
              >
                {targetLabel}
                {item.target_id != null && ` #${item.target_id}`}
              </Link>
            ) : (
              <span className="font-medium text-(--text-primary)">
                {targetLabel}
                {item.target_id != null && ` #${item.target_id}`}
              </span>
            )}
          </p>

          <p className="text-xs text-(--text-secondary) mt-0.5">
            {actor} {actionVerb} {targetAccusative}
          </p>

          {meta && (
            <p
              className="mt-1 text-[11px] sm:text-xs text-(--text-muted) truncate"
              title={meta.full}
            >
              {meta.short}
            </p>
          )}
        </div>

        <time
          dateTime={item.created_at}
          title={new Date(item.created_at).toLocaleString("ru-RU")}
          className="shrink-0 whitespace-nowrap text-[10px] sm:text-xs text-(--text-muted)"
        >
          {relativeTime(item.created_at)}
        </time>
      </div>
    </li>
  );
}
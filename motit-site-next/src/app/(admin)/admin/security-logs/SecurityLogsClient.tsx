
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ShieldCheck,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Ban,
  LogIn,
  LogOut,
  KeyRound,
  UserCog,
  ShieldAlert,
} from "lucide-react";
import {
  formatFullDateTime,
  formatRelativeTime,
  dayKey,
  formatDayGroupLabel,
} from "@/lib/format-time";

type SecurityLogItem = {
  uuid: string;
  event: string;
  status: string;
  severity: string;
  ip_address: string | null;
  user_agent: string | null;
  request_id: string | null;
  meta: unknown;
  created_at: string;
  actor: {
    uuid: string;
    full_name: string | null;
    username: string | null;
  } | null;
  subject: {
    uuid: string;
    full_name: string | null;
    username: string | null;
  } | null;
};

const EVENT_LABELS: Record<string, string> = {
  login_success: "Успешный вход",
  login_failed: "Неудачная попытка входа",
  logout: "Выход из системы",
  account_blocked: "Блокировка аккаунта",
  account_unblocked: "Разблокировка аккаунта",
  role_changed: "Изменение роли",
  password_changed: "Изменение пароля",
  password_reset: "Сброс пароля",
  access_denied: "Отказ в доступе",
  session_revoked: "Завершение сессии",
};

const STATUS_LABELS: Record<string, string> = {
  success: "Успешно",
  failure: "Ошибка",
  denied: "Отказано",
  blocked: "Заблокировано",
};

const SEVERITY_LABELS: Record<string, string> = {
  info: "Информация",
  warning: "Предупреждение",
  critical: "Критическое",
};

const STATUS_STYLES: Record<string, string> = {
  success: "bg-green-500/10 text-green-500",
  failure: "bg-red-500/10 text-red-500",
  denied: "bg-orange-500/10 text-orange-500",
  blocked: "bg-red-500/10 text-red-500",
};

const SEVERITY_STYLES: Record<string, string> = {
  info: "bg-(--bg-secondary) text-(--text-secondary)",
  warning: "bg-yellow-500/10 text-yellow-500",
  critical: "bg-red-500/10 text-red-500",
};

const EVENT_ICONS: Record<string, typeof ShieldCheck> = {
  login_success: LogIn,
  login_failed: ShieldAlert,
  logout: LogOut,
  account_blocked: Ban,
  account_unblocked: CheckCircle2,
  role_changed: UserCog,
  password_changed: KeyRound,
  password_reset: KeyRound,
  access_denied: AlertTriangle,
  session_revoked: ShieldAlert,
};

function formatMeta(meta: unknown): string | null {
  if (!meta || typeof meta !== "object") return null;

  return Object.entries(meta as Record<string, unknown>)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => {
      const formatted =
        typeof value === "object"
          ? JSON.stringify(value)
          : String(value);

      return `${key}: ${formatted}`;
    })
    .join(" · ") || null;
}

function displayUser(
  user: SecurityLogItem["actor"],
): string {
  if (!user) return "Неизвестный пользователь";

  return user.full_name || user.username || "Пользователь";
}

export function SecurityLogsClient() {
  const router = useRouter();

  const [items, setItems] = useState<SecurityLogItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [event, setEvent] = useState("");
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const hasFilters = Boolean(
    event || status || severity || dateFrom || dateTo,
  );

  useEffect(() => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "20",
    });

    if (event) params.set("event", event);
    if (status) params.set("status", status);
    if (severity) params.set("severity", severity);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params.toString()}`,
    );
  }, [page, event, status, severity, dateFrom, dateTo]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setIsLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: String(page),
        pageSize: "20",
      });

      if (event) params.set("event", event);
      if (status) params.set("status", status);
      if (severity) params.set("severity", severity);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);

      try {
        const response = await fetch(
          `/api/admin/security-logs?${params.toString()}`,
          { signal: controller.signal },
        );

        if (response.status === 401) {
          router.push("/login?from=/admin/security-logs");
          return;
        }

        if (response.status === 403) {
          router.push("/admin");
          return;
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();

        setItems(result.data ?? []);
        setTotalPages(result.meta?.totalPages ?? 1);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }

        console.error("Failed to load security logs:", err);
        setError("Не удалось загрузить журнал безопасности");
        setItems([]);
        setTotalPages(1);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    load();

    return () => controller.abort();
  }, [page, event, status, severity, dateFrom, dateTo, router]);

  const resetFilters = () => {
    setEvent("");
    setStatus("");
    setSeverity("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const grouped = useMemo(() => {
    const groups: {
      key: string;
      label: string;
      items: SecurityLogItem[];
    }[] = [];

    for (const item of items) {
      const date = new Date(item.created_at);
      const key = dayKey(date);
      const lastGroup = groups[groups.length - 1];

      if (!lastGroup || lastGroup.key !== key) {
        groups.push({
          key,
          label: formatDayGroupLabel(date),
          items: [],
        });
      }

      groups[groups.length - 1].items.push(item);
    }

    return groups;
  }, [items]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-(--bg-primary)">
      <header className="shrink-0 bg-(--bg-card) border-b border-(--border)">
        <div className="min-h-14 sm:h-20 flex items-center px-3 sm:px-6 max-w-6xl mx-auto w-full py-2 sm:py-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/admin"
              className="text-(--text-muted) hover:text-(--text-primary) transition-colors shrink-0 p-1"
              aria-label="Назад"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>

            <div className="w-9 h-9 sm:w-12 sm:h-12 bg-red-500/10 rounded-lg flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-red-500" />
            </div>

            <div className="min-w-0">
              <h1 className="text-sm sm:text-xl font-bold text-(--text-primary) truncate">
                Журнал безопасности
              </h1>
              <p className="text-[10px] sm:text-sm text-(--text-secondary)">
                Авторизация, доступ и события безопасности
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="max-w-6xl mx-auto w-full">
          <div className="bg-(--bg-card) rounded-xl border border-(--border) p-3 sm:p-4 shadow-sm mb-4 sm:mb-6">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-sm text-(--text-secondary)">
                <Search className="w-4 h-4 shrink-0" />
                <span>
                  Фильтрация событий безопасности
                </span>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <select
                  value={event}
                  onChange={(e) => {
                    setEvent(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 min-w-0 flex-1 sm:flex-none px-3 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) text-sm"
                >
                  <option value="">Все события</option>
                  {Object.entries(EVENT_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 min-w-0 flex-1 sm:flex-none px-3 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) text-sm"
                >
                  <option value="">Все результаты</option>
                  {Object.entries(STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  value={severity}
                  onChange={(e) => {
                    setSeverity(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 min-w-0 flex-1 sm:flex-none px-3 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) text-sm"
                >
                  <option value="">Все уровни</option>
                  {Object.entries(SEVERITY_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <label className="flex items-center gap-2 text-xs text-(--text-secondary)">
                  <span>С даты</span>
                  <input
                    type="date"
                    value={dateFrom}
                    max={dateTo || undefined}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      setPage(1);
                    }}
                    className="h-10 w-[145px] px-2 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) text-sm"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs text-(--text-secondary)">
                  <span>По дату</span>
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    onChange={(e) => {
                      setDateTo(e.target.value);
                      setPage(1);
                    }}
                    className="h-10 w-[145px] px-2 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) text-sm"
                  />
                </label>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="h-10 px-3 bg-(--bg-secondary) text-(--text-secondary) rounded-lg hover:text-(--text-primary) text-sm flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" />
                    Сбросить
                  </button>
                )}
              </div>
            </div>
          </div>

          <div
            className="bg-(--bg-card) rounded-xl border border-(--border) shadow-sm overflow-hidden"
            aria-busy={isLoading}
          >
            {isLoading ? (
              <div className="p-8 text-center text-sm text-(--text-muted)">
                Загрузка журнала безопасности…
              </div>
            ) : error ? (
              <div className="p-8 text-center">
                <p className="text-sm text-red-500">{error}</p>
              </div>
            ) : items.length === 0 ? (
              <div className="p-8 sm:p-12 text-center">
                <ShieldCheck className="w-10 h-10 text-(--text-muted) mx-auto mb-3" />
                <h3 className="font-semibold text-(--text-primary)">
                  {hasFilters ? "Ничего не найдено" : "Пока нет событий"}
                </h3>
                <p className="text-sm text-(--text-secondary) mt-1">
                  {hasFilters
                    ? "Измените параметры фильтрации"
                    : "Здесь будут отображаться события безопасности"}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-4 px-4 py-2 bg-(--accent) text-(--bg-primary) rounded-lg text-sm"
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            ) : (
              grouped.map((group) => (
                <section key={group.key}>
                  <h2 className="sticky top-0 z-10 border-b border-(--border) bg-(--bg-secondary) px-4 py-2 text-[10px] sm:text-xs font-medium uppercase tracking-wider text-(--text-muted)">
                    {group.label}
                  </h2>

                  <ul className="divide-y divide-(--border)">
                    {group.items.map((item) => (
                      <SecurityLogRow key={item.uuid} item={item} />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
            <p className="text-xs text-(--text-muted)">
              Страница {page} из {totalPages}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-2 bg-(--bg-card) border border-(--border) rounded-lg text-sm text-(--text-primary) disabled:opacity-50 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" />
                Назад
              </button>

              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-2 bg-(--bg-card) border border-(--border) rounded-lg text-sm text-(--text-primary) disabled:opacity-50 flex items-center gap-1"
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


function SecurityLogRow({ item }: { item: SecurityLogItem }) {
  const Icon = EVENT_ICONS[item.event] ?? ShieldAlert;
  const meta = formatMeta(item.meta);

  const showActor = item.event !== "login_failed" && item.actor !== null;
  const actor = showActor ? displayUser(item.actor) : null;

  const subject = item.subject
    ? displayUser(item.subject)
    : null;

  return (
    <li className="p-3 sm:p-4 hover:bg-(--bg-secondary)/50 transition-colors">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-red-500/10 text-red-500">
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-sm text-(--text-primary)">
              {EVENT_LABELS[item.event] ?? item.event}
            </span>

            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                STATUS_STYLES[item.status] ??
                "bg-(--bg-secondary) text-(--text-secondary)"
              }`}
            >
              {STATUS_LABELS[item.status] ?? item.status}
            </span>

            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                SEVERITY_STYLES[item.severity] ??
                "bg-(--bg-secondary) text-(--text-secondary)"
              }`}
            >
              {SEVERITY_LABELS[item.severity] ?? item.severity}
            </span>
          </div>

          {showActor && actor && (
            <p className="text-xs text-(--text-secondary) mt-1">
              Инициатор: {actor}
            </p>
          )}

          {subject && subject !== actor && (
            <p className="text-xs text-(--text-secondary)">
              Затронутый пользователь: {subject}
            </p>
          )}

          {meta && (
            <p
              className="mt-1 text-[11px] sm:text-xs text-(--text-muted) break-words"
              title={meta}
            >
              {meta}
            </p>
          )}

          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[10px] text-(--text-muted)">
            {item.ip_address && <span>IP: {item.ip_address}</span>}
            {item.request_id && <span>ID: {item.request_id}</span>}
          </div>
        </div>

        <time
          dateTime={item.created_at}
          title={formatFullDateTime(item.created_at)}
          className="shrink-0 whitespace-nowrap text-[10px] sm:text-xs text-(--text-muted)"
        >
          {formatRelativeTime(item.created_at)}
        </time>
      </div>
    </li>
  );
}
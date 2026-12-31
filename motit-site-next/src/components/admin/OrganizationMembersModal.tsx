"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Search,
    Users,
    X,
    Loader2,
    Mail,
    Phone,
    Star,
    UserRound,
    Save,
    Unlink,
    RefreshCw,
    ShieldCheck,
    AlertCircle,
    UserPlus,
    ChevronDown,
    ChevronUp,
    UserCheck,
} from "lucide-react";

type OrganizationMember = {
    id: number;
    uuid: string;
    username: string | null;
    email: string | null;
    full_name: string | null;
    phone: string | null;
    avatar_url: string | null;
    is_active: boolean;
    blocked: boolean;
    role_in_company: string;
    is_primary: boolean;
    joined_at: string | null;
};

type AvailableUser = {
    id: number;
    uuid: string;
    username: string | null;
    email: string | null;
    full_name: string | null;
    phone: string | null;
    is_active: boolean;
    blocked: boolean;
};

type OrganizationInfo = {
    uuid: string;
    name: string;
    inn: string | null;
};

type Props = {
    organization: OrganizationInfo;
    onClose: () => void;
    onChanged?: () => void;
};

export function OrganizationMembersModal({
    organization,
    onClose,
    onChanged,
}: Props) {
    const [members, setMembers] = useState<OrganizationMember[]>([]);
    const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
    const [search, setSearch] = useState("");
    const [candidateSearch, setCandidateSearch] = useState("");
    const [debouncedCandidateSearch, setDebouncedCandidateSearch] =
        useState("");
    const [loading, setLoading] = useState(true); // только первая загрузка
    const [refreshing, setRefreshing] = useState(false); // повторные загрузки
    const [busyId, setBusyId] = useState<number | null>(null);
    const [addingId, setAddingId] = useState<number | null>(null);
    const [roleDrafts, setRoleDrafts] = useState<Record<number, string>>({});
    const [newRole, setNewRole] = useState("member");
    const [error, setError] = useState<string | null>(null);
    const [addPanelOpen, setAddPanelOpen] = useState(false);
    const requestIdRef = useRef(0);

    const busy = busyId !== null || addingId !== null;

    // Задержка поиска кандидатов, чтобы не слать запрос на каждый символ.
    useEffect(() => {
        const timer = setTimeout(
            () => setDebouncedCandidateSearch(candidateSearch.trim()),
            300,
        );

        return () => clearTimeout(timer);
    }, [candidateSearch]);

    const loadMembers = useCallback(async () => {
        const requestId = ++requestIdRef.current;

        setRefreshing(true);
        setError(null);

        try {
            const params = new URLSearchParams();

            if (debouncedCandidateSearch) {
                params.set("q", debouncedCandidateSearch);
            }

            const response = await fetch(
                `/api/admin/organizations/${organization.uuid}/members?${params.toString()}`,
                { cache: "no-store" },
            );

            const data = await response.json().catch(() => ({}));

            // Ответ устаревшего запроса игнорируем.
            if (requestId !== requestIdRef.current) return;

            if (!response.ok) {
                throw new Error(data.error || "Не удалось загрузить состав");
            }

            const nextMembers: OrganizationMember[] = data.members ?? [];

            setMembers(nextMembers);
            setAvailableUsers(data.availableUsers ?? []);

            // Не затираем роли, которые пользователь уже начал редактировать.
            setRoleDrafts((current) =>
                Object.fromEntries(
                    nextMembers.map((member) => [
                        member.id,
                        current[member.id] ?? member.role_in_company,
                    ]),
                ),
            );
        } catch (e) {
            if (requestId !== requestIdRef.current) return;
            setError(e instanceof Error ? e.message : "Ошибка загрузки");
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [organization.uuid, debouncedCandidateSearch]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- setState
        void loadMembers();
    }, [loadMembers]);

    // Блокировка прокрутки и закрытие по Escape.
    useEffect(() => {
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose]);

    const filteredMembers = useMemo(() => {
        const q = search.trim().toLocaleLowerCase();

        if (!q) return members;

        return members.filter((member) =>
            [
                member.full_name,
                member.username,
                member.email,
                member.phone,
                member.role_in_company,
            ].some((value) => value?.toLocaleLowerCase().includes(q)),
        );
    }, [members, search]);

    const addMember = async (user: AvailableUser) => {
        setAddingId(user.id);
        setError(null);

        try {
            const response = await fetch(
                `/api/admin/users/${user.id}/organizations`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        organizationUuid: organization.uuid,
                        roleInCompany: newRole.trim() || "member",
                        isPrimary: false,
                    }),
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.error || "Не удалось добавить пользователя",
                );
            }

            await loadMembers();
            onChanged?.();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ошибка добавления");
        } finally {
            setAddingId(null);
        }
    };

    const updateMember = async (
        member: OrganizationMember,
        payload: {
            roleInCompany?: string;
            isPrimary?: boolean;
        },
    ) => {
        setBusyId(member.id);
        setError(null);

        try {
            const response = await fetch(
                `/api/admin/users/${member.id}/organizations/${organization.uuid}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(payload),
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Не удалось обновить участника");
            }

            await loadMembers();
            onChanged?.();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ошибка обновления");
        } finally {
            setBusyId(null);
        }
    };

    const removeMember = async (member: OrganizationMember) => {
        const name =
            member.full_name ||
            member.username ||
            member.email ||
            "пользователя";

        if (
            !window.confirm(
                `Отвязать пользователя «${name}» от организации «${organization.name}»?`,
            )
        ) {
            return;
        }

        setBusyId(member.id);
        setError(null);

        try {
            const response = await fetch(
                `/api/admin/users/${member.id}/organizations/${organization.uuid}`,
                { method: "DELETE" },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.error || "Не удалось отвязать пользователя",
                );
            }

            await loadMembers();
            onChanged?.();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ошибка удаления связи");
        } finally {
            setBusyId(null);
        }
    };

    const activeCount = members.filter(
        (member) => member.is_active && !member.blocked,
    ).length;

    return (
        <div
            className="fixed inset-0 z-[10000] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-center sm:p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) {
                    onClose();
                }
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="organization-members-title"
                className="flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-(--border) bg-(--bg-card) shadow-2xl animate-in slide-in-from-bottom duration-200 sm:max-h-[92dvh] sm:max-w-5xl sm:rounded-2xl sm:animate-in sm:fade-in-0 sm:zoom-in-95"
            >
                {/* Шапка */}
                <header className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-3.5 sm:px-6 sm:py-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                            <Users className="h-5 w-5 text-(--accent)" />
                        </div>

                        <div className="min-w-0">
                            <h2
                                id="organization-members-title"
                                className="truncate text-base font-semibold text-(--text-primary)"
                            >
                                Состав организации
                            </h2>

                            <p className="truncate text-xs text-(--text-muted)">
                                {organization.name}
                                {organization.inn
                                    ? ` · ИНН ${organization.inn}`
                                    : ""}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Закрыть"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-(--text-muted) transition-colors hover:bg-(--bg-secondary) hover:text-(--text-primary) disabled:opacity-50"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </header>

                {/* Статистика */}
                <div className="shrink-0 border-b border-(--border) px-4 py-3 sm:px-6">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-(--text-secondary)">
                            <Users className="h-3.5 w-3.5" />
                            Всего:
                            <strong className="text-(--text-primary)">
                                {members.length}
                            </strong>
                        </span>

                        <span className="inline-flex items-center gap-1.5 text-emerald-400">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Активных: {activeCount}
                        </span>

                        <span className="inline-flex items-center gap-1.5 text-(--text-muted)">
                            <UserCheck className="h-3.5 w-3.5" />
                            Отображается: {filteredMembers.length}
                        </span>

                        <button
                            type="button"
                            onClick={() => void loadMembers()}
                            disabled={refreshing || busy}
                            className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-(--text-secondary) transition-colors hover:bg-(--bg-secondary) disabled:opacity-50"
                        >
                            <RefreshCw
                                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                            />
                            Обновить
                        </button>
                    </div>
                </div>

                {/* Панель добавления */}
                <div className="shrink-0 border-b border-(--border) px-4 py-3 sm:px-6">
                    <div className="overflow-hidden rounded-xl border border-(--border) bg-(--bg-secondary)/40">
                        <button
                            type="button"
                            onClick={() =>
                                setAddPanelOpen((current) => !current)
                            }
                            aria-expanded={addPanelOpen}
                            aria-controls="add-member-panel"
                            className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-(--bg-secondary) sm:px-4"
                        >
                            <span className="flex min-w-0 items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim)">
                                    <UserPlus className="h-4 w-4 text-(--accent)" />
                                </span>

                                <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-(--text-primary)">
                                        Добавить пользователя
                                    </span>
                                    <span className="mt-0.5 block text-xs text-(--text-muted)">
                                        Найти и добавить участника организации
                                    </span>
                                </span>
                            </span>

                            <span className="flex shrink-0 items-center gap-2">
                                {availableUsers.length > 0 && (
                                    <span className="rounded-full bg-(--accent-dim) px-2.5 py-1 text-xs font-medium text-(--accent)">
                                        {availableUsers.length}
                                    </span>
                                )}

                                {addPanelOpen ? (
                                    <ChevronUp className="h-4 w-4 text-(--text-muted)" />
                                ) : (
                                    <ChevronDown className="h-4 w-4 text-(--text-muted)" />
                                )}
                            </span>
                        </button>

                        {addPanelOpen && (
                            <div
                                id="add-member-panel"
                                className="max-h-[45dvh] overflow-y-auto overscroll-contain border-t border-(--border) p-3 sm:p-4"
                            >
                                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px] sm:items-end">
                                    <label className="block min-w-0">
                                        <span className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                                            Поиск пользователя
                                        </span>
                                        <span className="relative block">
                                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />
                                            <input
                                                type="text"
                                                inputMode="search"
                                                autoComplete="off"
                                                value={candidateSearch}
                                                onChange={(event) =>
                                                    setCandidateSearch(
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="Имя, логин или email..."
                                                className="h-10 w-full rounded-lg border border-(--border) bg-(--bg-card) pl-9 pr-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) focus:border-(--accent)"
                                            />
                                        </span>
                                    </label>

                                    <label className="block min-w-0">
                                        <span className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                                            Роль в организации
                                        </span>
                                        <input
                                            value={newRole}
                                            onChange={(event) =>
                                                setNewRole(event.target.value)
                                            }
                                            maxLength={50}
                                            placeholder="Например: member"
                                            aria-invalid={!newRole.trim()}
                                            className={`h-10 w-full rounded-lg border bg-(--bg-card) px-3 text-sm text-(--text-primary) outline-none focus:border-(--accent) ${
                                                newRole.trim()
                                                    ? "border-(--border)"
                                                    : "border-red-500/50"
                                            }`}
                                        />
                                    </label>
                                </div>

                                {!newRole.trim() && (
                                    <p className="mt-2 text-xs text-red-400">
                                        Укажите роль, чтобы добавлять
                                        пользователей.
                                    </p>
                                )}

                                <div className="mt-3">
                                    <div className="mb-2 flex items-center justify-between gap-2">
                                        <p className="text-xs font-medium text-(--text-secondary)">
                                            Доступные пользователи
                                        </p>

                                        {refreshing && (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-(--accent)" />
                                        )}
                                    </div>

                                    {loading ? (
                                        <div className="flex items-center justify-center gap-2 py-6 text-sm text-(--text-muted)">
                                            <Loader2 className="h-4 w-4 animate-spin text-(--accent)" />
                                            Загружаем пользователей...
                                        </div>
                                    ) : availableUsers.length > 0 ? (
                                        <div className="space-y-2">
                                            {availableUsers.map((user) => {
                                                const name =
                                                    user.full_name ||
                                                    user.username ||
                                                    user.email ||
                                                    `Пользователь #${user.id}`;

                                                const isAdding =
                                                    addingId === user.id;

                                                return (
                                                    <div
                                                        key={user.uuid}
                                                        className="flex flex-col gap-2 rounded-lg border border-(--border) bg-(--bg-card) p-3 sm:flex-row sm:items-center sm:justify-between"
                                                    >
                                                        <div className="flex min-w-0 items-center gap-3">
                                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim)">
                                                                <UserRound className="h-4 w-4 text-(--accent)" />
                                                            </div>

                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate text-sm font-medium text-(--text-primary)">
                                                                    {name}
                                                                </p>

                                                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--text-muted)">
                                                                    {user.username && (
                                                                        <span>
                                                                            @
                                                                            {
                                                                                user.username
                                                                            }
                                                                        </span>
                                                                    )}

                                                                    {user.email && (
                                                                        <span className="inline-flex min-w-0 items-center gap-1">
                                                                            <Mail className="h-3 w-3 shrink-0" />
                                                                            <span className="break-all">
                                                                                {
                                                                                    user.email
                                                                                }
                                                                            </span>
                                                                        </span>
                                                                    )}

                                                                    {user.phone && (
                                                                        <span className="inline-flex items-center gap-1">
                                                                            <Phone className="h-3 w-3" />
                                                                            {
                                                                                user.phone
                                                                            }
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                                                            <span
                                                                className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                                                                    user.blocked ||
                                                                    !user.is_active
                                                                        ? "bg-red-500/10 text-red-400"
                                                                        : "bg-emerald-500/10 text-emerald-400"
                                                                }`}
                                                            >
                                                                {user.blocked
                                                                    ? "Заблокирован"
                                                                    : user.is_active
                                                                      ? "Активен"
                                                                      : "Неактивен"}
                                                            </span>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    void addMember(
                                                                        user,
                                                                    )
                                                                }
                                                                disabled={
                                                                    busy ||
                                                                    !newRole.trim()
                                                                }
                                                                className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-(--accent) px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                                                            >
                                                                {isAdding ? (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                ) : (
                                                                    <UserPlus className="h-3.5 w-3.5" />
                                                                )}
                                                                {isAdding
                                                                    ? "Добавление..."
                                                                    : "Добавить"}
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="py-6 text-center">
                                            <Users className="mx-auto mb-2 h-6 w-6 text-(--text-muted)" />
                                            <p className="text-sm font-medium text-(--text-secondary)">
                                                {debouncedCandidateSearch
                                                    ? "Пользователи не найдены"
                                                    : "Нет доступных пользователей"}
                                            </p>
                                            <p className="mt-1 text-xs text-(--text-muted)">
                                                {debouncedCandidateSearch
                                                    ? "Попробуйте изменить поисковый запрос."
                                                    : "Все пользователи уже состоят в организации."}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Основная область участников */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                    <div className="shrink-0 px-4 pb-3 pt-4 sm:px-6">
                        <label className="relative block">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />
                            <input
                                type="text"
                                inputMode="search"
                                autoComplete="off"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Поиск среди участников..."
                                className="h-10 w-full rounded-xl border border-(--border) bg-(--bg-secondary) pl-9 pr-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-muted) focus:border-(--accent)"
                            />
                        </label>
                    </div>

                    {error && (
                        <div className="mx-4 mb-3 flex shrink-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400 sm:mx-6">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span className="min-w-0 flex-1">{error}</span>
                            <button
                                type="button"
                                onClick={() => setError(null)}
                                className="shrink-0 hover:underline"
                            >
                                Закрыть
                            </button>
                        </div>
                    )}

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6">
                        {loading ? (
                            <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-(--text-muted)">
                                <Loader2 className="h-5 w-5 animate-spin text-(--accent)" />
                                Загружаем участников...
                            </div>
                        ) : filteredMembers.length === 0 ? (
                            <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-(--border) text-center">
                                <Users className="mb-3 h-9 w-9 text-(--text-muted)" />
                                <p className="text-sm font-medium text-(--text-primary)">
                                    {members.length === 0
                                        ? "В организации пока нет участников"
                                        : "Участники не найдены"}
                                </p>
                                <p className="mt-1 text-xs text-(--text-muted)">
                                    {members.length === 0
                                        ? "Добавьте пользователей через верхнюю панель."
                                        : "Попробуйте изменить поисковый запрос."}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {filteredMembers.map((member) => {
                                    const isBusy = busyId === member.id;

                                    const name =
                                        member.full_name ||
                                        member.username ||
                                        member.email ||
                                        `Пользователь #${member.id}`;

                                    return (
                                        <article
                                            key={member.uuid}
                                            className="rounded-xl border border-(--border) bg-(--bg-card) p-3 transition-colors hover:border-(--accent)/30 sm:p-4"
                                        >
                                            <div className="flex min-w-0 items-start gap-3">
                                                {member.avatar_url ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={member.avatar_url}
                                                        alt=""
                                                        className="h-10 w-10 shrink-0 rounded-xl object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                                                        <UserRound className="h-5 w-5 text-(--accent)" />
                                                    </div>
                                                )}

                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <h3 className="break-words text-sm font-semibold text-(--text-primary)">
                                                            {name}
                                                        </h3>

                                                        {member.is_primary && (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-400">
                                                                <Star className="h-3 w-3" />
                                                                Основная
                                                            </span>
                                                        )}
                                                    </div>

                                                    {member.username && (
                                                        <p className="mt-0.5 text-xs text-(--text-muted)">
                                                            @{member.username}
                                                        </p>
                                                    )}

                                                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                                        {member.email && (
                                                            <span className="inline-flex items-center gap-1.5 break-all text-xs text-(--text-secondary)">
                                                                <Mail className="h-3 w-3 shrink-0 text-(--text-muted)" />
                                                                {member.email}
                                                            </span>
                                                        )}

                                                        {member.phone && (
                                                            <span className="inline-flex items-center gap-1.5 text-xs text-(--text-secondary)">
                                                                <Phone className="h-3 w-3 shrink-0 text-(--text-muted)" />
                                                                {member.phone}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <span
                                                    className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-medium ${
                                                        member.blocked ||
                                                        !member.is_active
                                                            ? "border-red-500/20 bg-red-500/10 text-red-400"
                                                            : "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                                                    }`}
                                                >
                                                    {member.blocked
                                                        ? "Заблокирован"
                                                        : member.is_active
                                                          ? "Активен"
                                                          : "Неактивен"}
                                                </span>
                                            </div>

                                            <div className="mt-3 grid gap-2 border-t border-(--border) pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                                                <label className="min-w-0">
                                                    <span className="mb-1 block text-[11px] font-medium text-(--text-muted)">
                                                        Роль в организации
                                                    </span>
                                                    <input
                                                        value={
                                                            roleDrafts[
                                                                member.id
                                                            ] ?? ""
                                                        }
                                                        onChange={(event) =>
                                                            setRoleDrafts(
                                                                (current) => ({
                                                                    ...current,
                                                                    [member.id]:
                                                                        event
                                                                            .target
                                                                            .value,
                                                                }),
                                                            )
                                                        }
                                                        disabled={isBusy}
                                                        maxLength={50}
                                                        className="h-9 w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 text-sm text-(--text-primary) outline-none focus:border-(--accent) disabled:opacity-50"
                                                    />
                                                </label>

                                                <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void updateMember(
                                                                member,
                                                                {
                                                                    roleInCompany:
                                                                        roleDrafts[
                                                                            member
                                                                                .id
                                                                        ] ?? "",
                                                                },
                                                            )
                                                        }
                                                        disabled={
                                                            isBusy ||
                                                            !(
                                                                roleDrafts[
                                                                    member.id
                                                                ] ?? ""
                                                            ).trim() ||
                                                            (
                                                                roleDrafts[
                                                                    member.id
                                                                ] ?? ""
                                                            ).trim() ===
                                                                member.role_in_company
                                                        }
                                                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-(--border) px-2.5 text-xs text-(--text-secondary) transition-colors hover:bg-(--bg-secondary) disabled:opacity-40 sm:px-3"
                                                    >
                                                        {isBusy ? (
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        ) : (
                                                            <Save className="h-3.5 w-3.5" />
                                                        )}
                                                        Сохранить
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void updateMember(
                                                                member,
                                                                {
                                                                    isPrimary: true,
                                                                },
                                                            )
                                                        }
                                                        disabled={
                                                            isBusy ||
                                                            member.is_primary
                                                        }
                                                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-(--border) px-2.5 text-xs text-(--text-secondary) transition-colors hover:border-amber-500/30 hover:bg-amber-500/10 hover:text-amber-400 disabled:opacity-40 sm:px-3"
                                                    >
                                                        <Star className="h-3.5 w-3.5" />
                                                        Основная
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void removeMember(
                                                                member,
                                                            )
                                                        }
                                                        disabled={isBusy}
                                                        className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-red-500/20 px-3 text-xs text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-40 sm:col-span-1"
                                                    >
                                                        {isBusy ? (
                                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                        ) : (
                                                            <Unlink className="h-3.5 w-3.5" />
                                                        )}
                                                        Отвязать
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Нижняя панель */}
                <footer className="shrink-0 border-t border-(--border) bg-(--bg-card) px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6">
                    <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-(--text-muted)">
                            Показано {filteredMembers.length} из{" "}
                            {members.length}
                        </p>

                        <button
                            type="button"
                            onClick={onClose}
                            disabled={busy}
                            className="rounded-xl border border-(--border) px-4 py-2 text-sm font-medium text-(--text-secondary) transition-colors hover:bg-(--bg-secondary) disabled:opacity-50"
                        >
                            Закрыть
                        </button>
                    </div>
                </footer>
            </section>
        </div>
    );
}

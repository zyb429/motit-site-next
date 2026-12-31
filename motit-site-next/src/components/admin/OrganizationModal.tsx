"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X, Search, Users, UserPlus, Check } from "lucide-react";
import { OrganizationMembersModal } from "./OrganizationMembersModal";

type Organization = {
    uuid: string;
    name: string;
    inn: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    is_active: boolean;
};

type UserOption = {
    id: number;
    username: string;
    email: string;
    full_name: string | null;
};

interface Props {
    organization?: Organization;
    onClose: () => void;
    onSaved: () => void;
}

export function OrganizationModal({ organization, onClose, onSaved }: Props) {
    const router = useRouter();
    const isEdit = Boolean(organization);

    const [form, setForm] = useState({
        name: organization?.name ?? "",
        inn: organization?.inn ?? "",
        email: organization?.email ?? "",
        phone: organization?.phone ?? "",
        address: organization?.address ?? "",
        is_active: organization?.is_active ?? true,
    });

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [memberSearch, setMemberSearch] = useState("");
    const [users, setUsers] = useState<UserOption[]>([]);
    const [selectedUsers, setSelectedUsers] = useState<UserOption[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [memberRole, setMemberRole] = useState("member");
    const [showMembers, setShowMembers] = useState(false);

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !saving && !showMembers) {
                onClose();
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener("keydown", handleEscape);
        };
    }, [onClose, saving, showMembers]);

    useEffect(() => {
        if (isEdit || !memberSearch.trim()) {
            // eslint-disable-next-line react-hooks/set-state-in-effect -- сброс результатов при пустом поиске
            setUsers([]);
            return;
        }

        const controller = new AbortController();

        const loadUsers = async () => {
            setLoadingUsers(true);

            try {
                const response = await fetch(
                    `/api/admin/users?q=${encodeURIComponent(memberSearch.trim())}`,
                    {
                        cache: "no-store",
                        signal: controller.signal,
                    },
                );

                const data = await response.json().catch(() => ({}));

                if (!response.ok) {
                    throw new Error(
                        data.error || "Не удалось загрузить пользователей",
                    );
                }

                const selectedIds = new Set(
                    selectedUsers.map((user) => user.id),
                );

                setUsers(
                    (data.data ?? []).filter(
                        (user: UserOption) => !selectedIds.has(user.id),
                    ),
                );
            } catch (e) {
                if (e instanceof Error && e.name !== "AbortError") {
                    setError(e.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoadingUsers(false);
                }
            }
        };

        void loadUsers();

        return () => controller.abort();
    }, [memberSearch, isEdit, selectedUsers]);

    const selectedIds = useMemo(
        () => new Set(selectedUsers.map((user) => user.id)),
        [selectedUsers],
    );

    const toggleUser = (user: UserOption) => {
        setSelectedUsers((current) =>
            current.some((item) => item.id === user.id)
                ? current.filter((item) => item.id !== user.id)
                : [...current, user],
        );
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        setSaving(true);
        setError(null);

        try {
            const response = await fetch(
                isEdit
                    ? `/api/admin/organizations/${organization!.uuid}`
                    : "/api/admin/organizations",
                {
                    method: isEdit ? "PATCH" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(form),
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Ошибка сохранения организации");
            }

            if (!isEdit && selectedUsers.length > 0) {
                const createdOrganization = data.organization;

                if (!createdOrganization?.uuid) {
                    throw new Error(
                        "Организация создана, но сервер не вернул её идентификатор",
                    );
                }

                const results = await Promise.allSettled(
                    selectedUsers.map(async (user) => {
                        const linkResponse = await fetch(
                            `/api/admin/users/${user.id}/organizations`,
                            {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                    organizationUuid: createdOrganization.uuid,
                                    roleInCompany:
                                        memberRole.trim() || "member",
                                    isPrimary: false,
                                }),
                            },
                        );

                        const linkData = await linkResponse
                            .json()
                            .catch(() => ({}));

                        if (!linkResponse.ok) {
                            throw new Error(
                                `${user.full_name || user.username}: ${
                                    linkData.error || "ошибка привязки"
                                }`,
                            );
                        }
                    }),
                );

                const failed = results
                    .filter(
                        (result): result is PromiseRejectedResult =>
                            result.status === "rejected",
                    )
                    .map((result) =>
                        result.reason instanceof Error
                            ? result.reason.message
                            : "Не удалось добавить участника",
                    );

                if (failed.length > 0) {
                    throw new Error(
                        `Организация создана, но не все участники добавлены:\n${failed.join("\n")}`,
                    );
                }
            }

            onSaved();
        } catch (e) {
            setError(e instanceof Error ? e.message : "Ошибка сохранения");
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div
                className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
                onMouseDown={(event) => {
                    if (
                        event.target === event.currentTarget &&
                        !saving &&
                        !showMembers
                    ) {
                        onClose();
                    }
                }}
            >
                <section
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="organization-modal-title"
                    className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-(--border) bg-(--bg-card) shadow-2xl animate-in slide-in-from-bottom duration-200 sm:max-h-[90dvh] sm:max-w-xl sm:rounded-xl sm:animate-in sm:fade-in-0 sm:zoom-in-95"
                >
                    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-(--border) px-4 py-4">
                        <div className="min-w-0">
                            <h2
                                id="organization-modal-title"
                                className="text-lg font-semibold text-(--text-primary)"
                            >
                                {isEdit
                                    ? "Редактировать организацию"
                                    : "Новая организация"}
                            </h2>

                            {isEdit && (
                                <p className="mt-0.5 truncate text-xs text-(--text-muted)">
                                    {organization?.name}
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            aria-label="Закрыть"
                            className="rounded-lg p-2 text-(--text-muted) hover:bg-(--bg-secondary) disabled:opacity-50"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </header>

                    <form
                        onSubmit={handleSubmit}
                        className="flex min-h-0 flex-1 flex-col overflow-hidden"
                    >
                        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4">
                            {error && (
                                <div className="whitespace-pre-line rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
                                    {error}
                                </div>
                            )}

                            <Field label="Название">
                                <input
                                    value={form.name}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            name: e.target.value,
                                        })
                                    }
                                    required
                                    minLength={2}
                                    disabled={saving}
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="ИНН">
                                <input
                                    value={form.inn}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            inn: e.target.value,
                                        })
                                    }
                                    disabled={saving}
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="Email">
                                <input
                                    type="email"
                                    value={form.email}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            email: e.target.value,
                                        })
                                    }
                                    disabled={saving}
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="Телефон">
                                <input
                                    type="tel"
                                    value={form.phone}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            phone: e.target.value,
                                        })
                                    }
                                    disabled={saving}
                                    className={inputClass}
                                />
                            </Field>

                            <Field label="Адрес">
                                <textarea
                                    rows={3}
                                    value={form.address}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            address: e.target.value,
                                        })
                                    }
                                    disabled={saving}
                                    className={`${inputClass} resize-none`}
                                />
                            </Field>

                            {isEdit ? (
                                <>
                                    <div className="border-t border-(--border) pt-3">
                                        <label className="flex cursor-pointer items-center gap-2 text-sm text-(--text-secondary)">
                                            <input
                                                type="checkbox"
                                                checked={form.is_active}
                                                onChange={(e) =>
                                                    setForm({
                                                        ...form,
                                                        is_active:
                                                            e.target.checked,
                                                    })
                                                }
                                                disabled={saving}
                                                className="h-4 w-4 accent-(--accent)"
                                            />
                                            Активна
                                        </label>
                                    </div>

                                    <div className="border-t border-(--border) pt-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowMembers(true)}
                                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-(--border) text-sm font-medium text-(--text-secondary) hover:bg-(--bg-secondary)"
                                        >
                                            <Users className="h-4 w-4" />
                                            Управление составом организации
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="space-y-3 border-t border-(--border) pt-4">
                                    <div className="flex items-center gap-2">
                                        <Users className="h-4 w-4 text-(--accent)" />
                                        <h3 className="text-sm font-semibold text-(--text-primary)">
                                            Состав организации
                                        </h3>
                                        <span className="text-xs text-(--text-muted)">
                                            Выбрано: {selectedUsers.length}
                                        </span>
                                    </div>

                                    <Field label="Роль добавляемых участников">
                                        <input
                                            value={memberRole}
                                            onChange={(e) =>
                                                setMemberRole(e.target.value)
                                            }
                                            maxLength={50}
                                            disabled={saving}
                                            placeholder="Например, директор"
                                            className={inputClass}
                                        />
                                    </Field>

                                    <label className="relative block">
                                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--text-muted)" />
                                        <input
                                            value={memberSearch}
                                            onChange={(e) =>
                                                setMemberSearch(e.target.value)
                                            }
                                            disabled={saving}
                                            placeholder="Поиск пользователей по имени, логину или email..."
                                            className={`${inputClass} pl-9`}
                                        />
                                    </label>

                                    {loadingUsers && (
                                        <div className="flex items-center gap-2 text-xs text-(--text-muted)">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Поиск пользователей...
                                        </div>
                                    )}

                                    {users.length > 0 && (
                                        <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-(--border) p-2">
                                            {users.map((user) => (
                                                <button
                                                    key={user.id}
                                                    type="button"
                                                    onClick={() =>
                                                        toggleUser(user)
                                                    }
                                                    className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-(--bg-secondary)"
                                                >
                                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-(--accent-dim)">
                                                        <UserPlus className="h-4 w-4 text-(--accent)" />
                                                    </span>

                                                    <span className="min-w-0 flex-1">
                                                        <span className="block truncate text-xs font-medium text-(--text-primary)">
                                                            {user.full_name ||
                                                                user.username ||
                                                                user.email}
                                                        </span>
                                                        <span className="block truncate text-[11px] text-(--text-muted)">
                                                            {user.email ||
                                                                `@${user.username}`}
                                                        </span>
                                                    </span>

                                                    {selectedIds.has(
                                                        user.id,
                                                    ) && (
                                                        <Check className="h-4 w-4 text-(--accent)" />
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {selectedUsers.length > 0 && (
                                        <div className="space-y-1">
                                            <p className="text-xs font-medium text-(--text-muted)">
                                                Будут добавлены после создания:
                                            </p>

                                            {selectedUsers.map((user) => (
                                                <div
                                                    key={user.id}
                                                    className="flex items-center justify-between gap-2 rounded-lg bg-(--bg-secondary) px-3 py-2"
                                                >
                                                    <span className="min-w-0 truncate text-xs text-(--text-primary)">
                                                        {user.full_name ||
                                                            user.username ||
                                                            user.email}
                                                    </span>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            toggleUser(user)
                                                        }
                                                        className="shrink-0 text-xs text-red-400 hover:underline"
                                                    >
                                                        Убрать
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <footer className="flex shrink-0 justify-end gap-2 border-t border-(--border) bg-(--bg-card) px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={saving}
                                className="rounded-lg px-4 py-2 text-sm text-(--text-secondary) hover:bg-(--bg-secondary) disabled:opacity-50"
                            >
                                Отмена
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="flex items-center gap-2 rounded-lg bg-(--accent) px-4 py-2 text-sm font-medium text-(--bg-primary) hover:opacity-90 disabled:opacity-50"
                            >
                                {saving && (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                {isEdit ? "Сохранить" : "Создать"}
                            </button>
                        </footer>
                    </form>
                </section>
            </div>

            {showMembers && organization && (
                <OrganizationMembersModal
                    organization={organization}
                    onClose={() => setShowMembers(false)}
                    onChanged={() => router.refresh()}
                />
            )}
        </>
    );
}

const inputClass =
    "h-10 w-full rounded-lg border border-(--border) bg-(--bg-secondary) px-3 py-2 text-sm text-(--text-primary) outline-none focus:border-(--accent) disabled:opacity-50";

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block">
            <span className="mb-1 block text-xs font-medium text-(--text-muted)">
                {label}
            </span>
            {children}
        </label>
    );
}

"use client";

import { useState, useMemo } from "react";
import { X, Search, Check } from "lucide-react";
import type { ChatListItem } from "@/lib/db/chat";

export function ForwardDialog({
    chats,
    currentUserUuid,
    onCloseAction,
    onForwardAction,
}: {
    chats: ChatListItem[];
    currentUserUuid: string;
    onCloseAction: () => void;
    onForwardAction: (chatUuids: string[]) => Promise<void>;
}) {
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const filtered = useMemo(() => {
        if (!search.trim()) return chats;

        const q = search.toLowerCase();

        return chats.filter((c) => {
            const other = c.members.find(
                (m) => m.user.uuid !== currentUserUuid,
            );

            const name =
                c.kind === "direct"
                    ? (other?.user.full_name ?? other?.user.username ?? "")
                    : (c.name ?? "");

            return name.toLowerCase().includes(q);
        });
    }, [chats, search, currentUserUuid]);

    function toggle(uuid: string) {
        setSelected((prev) => {
            const next = new Set(prev);

            if (next.has(uuid)) next.delete(uuid);
            else next.add(uuid);

            return next;
        });
    }

    async function handleForward() {
        if (selected.size === 0 || loading) return;

        setLoading(true);
        setError(null);

        try {
            await onForwardAction([...selected]);
            onCloseAction();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Не удалось переслать сообщение",
            );
        } finally {
            setLoading(false);
        }
    }

    function chatName(c: ChatListItem): string {
        if (c.kind === "direct") {
            const other = c.members.find(
                (m) => m.user.uuid !== currentUserUuid,
            );

            return other?.user.full_name ?? other?.user.username ?? "—";
        }

        return c.name ?? "—";
    }

    return (
        <div className="fixed inset-0 z-120 flex items-center justify-center bg-black/50 p-4">
            <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-xl border border-(--border) bg-(--bg-card)">
                <div className="flex items-center justify-between border-b border-(--border) p-4">
                    <h3 className="text-sm font-semibold text-(--text)">
                        Переслать в…
                    </h3>

                    <button
                        type="button"
                        onClick={onCloseAction}
                        aria-label="Закрыть"
                        className="text-(--text-muted) transition-colors hover:text-(--text)"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="border-b border-(--border) p-3">
                    <div className="relative">
                        <Search
                            size={14}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-(--text-muted)"
                        />

                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Поиск чатов…"
                            className="
                w-full rounded-lg border border-(--border)
                bg-(--bg-primary) py-2 pl-8 pr-3
                text-sm text-(--text)
                outline-none focus:border-(--accent)
              "
                        />
                    </div>
                </div>

                {error && (
                    <div
                        role="alert"
                        className="mx-3 mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-500"
                    >
                        {error}
                    </div>
                )}

                <div className="flex-1 overflow-y-auto p-2">
                    {filtered.length === 0 ? (
                        <div className="py-8 text-center text-sm text-(--text-muted)">
                            {search
                                ? "Ничего не найдено"
                                : "Нет доступных чатов"}
                        </div>
                    ) : (
                        filtered.map((c) => {
                            const isSelected = selected.has(c.uuid);

                            return (
                                <button
                                    key={c.uuid}
                                    type="button"
                                    onClick={() => toggle(c.uuid)}
                                    className={`
                    flex w-full items-center gap-3 rounded-lg p-2
                    text-left transition-colors
                    ${
                        isSelected
                            ? "bg-(--accent-dim)"
                            : "hover:bg-(--bg-primary)"
                    }
                  `}
                                >
                                    <div
                                        className={`
                      flex h-5 w-5 shrink-0 items-center
                      justify-center rounded border
                      ${
                          isSelected
                              ? "border-(--accent) bg-(--accent)"
                              : "border-(--border)"
                      }
                    `}
                                    >
                                        {isSelected && (
                                            <Check
                                                size={14}
                                                className="text-white"
                                            />
                                        )}
                                    </div>

                                    <div className="truncate text-sm text-(--text)">
                                        {chatName(c)}
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>

                <div className="border-t border-(--border) p-3">
                    <button
                        type="button"
                        onClick={handleForward}
                        disabled={selected.size === 0 || loading}
                        className="
              w-full rounded-lg bg-(--accent) px-4 py-2
              text-sm font-medium text-white
              transition-opacity hover:opacity-90
              disabled:cursor-not-allowed disabled:opacity-50
            "
                    >
                        {loading
                            ? "Пересылка…"
                            : `Переслать (${selected.size})`}
                    </button>
                </div>
            </div>
        </div>
    );
}

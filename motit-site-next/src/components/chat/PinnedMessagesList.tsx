"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    ArrowLeft,
    Pin,
    PinOff,
    Image as ImageIcon,
    Paperclip,
    FileText,
    MessageCircle,
    Loader2,
    MoreHorizontal,
    Forward,
} from "lucide-react";

import type { ChatListItem, PinnedMessageItem } from "@/lib/db/chat";
import { ForwardDialog } from "@/components/chat/ForwardDialog";

type Props = {
    chatUuid: string;
    basePath: string;
    initialPinned: PinnedMessageItem[];
    chatName: string;
    currentUserUuid: string;
    chats: ChatListItem[];
};

type PinnedGroup = {
    key: string;
    label: string;
    items: PinnedMessageItem[];
};

function getDateKey(value: Date | string | null) {
    if (!value) return "unknown";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "unknown";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getDayStart(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDateGroupLabel(value: Date | string | null) {
    if (!value) return "Дата неизвестна";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Дата неизвестна";
    }

    const today = getDayStart(new Date());
    const target = getDayStart(date);

    const difference = Math.round(
        (today.getTime() - target.getTime()) / 86_400_000,
    );

    if (difference === 0) return "Сегодня";
    if (difference === 1) return "Вчера";

    const monday = new Date(today);
    const dayOfWeek = (monday.getDay() + 6) % 7;
    monday.setDate(monday.getDate() - dayOfWeek);

    if (target >= monday && target < today) {
        return new Intl.DateTimeFormat("ru-RU", {
            weekday: "long",
        }).format(date);
    }

    return new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "long",
        year:
            date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    }).format(date);
}

function formatTime(value: Date | string | null) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
    }).format(date);
}

function groupPinnedMessages(items: PinnedMessageItem[]): PinnedGroup[] {
    const sorted = [...items].sort((a, b) => {
        const dateA = a.message.created_at
            ? new Date(a.message.created_at).getTime()
            : 0;
        const dateB = b.message.created_at
            ? new Date(b.message.created_at).getTime()
            : 0;

        return dateB - dateA;
    });

    const groups = new Map<string, PinnedGroup>();

    for (const item of sorted) {
        const key = getDateKey(item.message.created_at);

        let group = groups.get(key);

        if (!group) {
            group = {
                key,
                label: getDateGroupLabel(item.message.created_at),
                items: [],
            };

            groups.set(key, group);
        }

        group.items.push(item);
    }

    return [...groups.values()];
}

function getAuthorName(message: PinnedMessageItem["message"]) {
    return message.user?.full_name || message.user?.username || "Пользователь";
}

function getMessagePreview(item: PinnedMessageItem) {
    const message = item.message;

    if (message.content.trim()) {
        return message.content;
    }

    const firstAttachment = message.attachments[0]?.file;

    if (!firstAttachment) {
        return "Сообщение без текста";
    }

    if (firstAttachment.mime?.startsWith("image/")) {
        return "Фотография";
    }

    if (firstAttachment.mime?.startsWith("video/")) {
        return "Видео";
    }

    if (firstAttachment.mime?.startsWith("audio/")) {
        return "Аудио";
    }

    return firstAttachment.name || "Вложение";
}

function AttachmentIcon({ item }: { item: PinnedMessageItem }) {
    const attachment = item.message.attachments[0];

    if (!attachment) {
        return <MessageCircle size={18} />;
    }

    const mime = attachment.file.mime ?? "";

    if (mime.startsWith("image/") || mime.startsWith("video/")) {
        return <ImageIcon size={18} />;
    }

    if (mime.startsWith("audio/")) {
        return <FileText size={18} />;
    }

    return <Paperclip size={18} />;
}

export function PinnedMessagesList({
    chatUuid,
    basePath,
    initialPinned,
    chatName,
    currentUserUuid,
    chats,
}: Props) {
    const router = useRouter();

    const [pinned, setPinned] = useState(initialPinned);
    const [unpinning, setUnpinning] = useState<string | null>(null);
    const [forwarding, setForwarding] = useState<PinnedMessageItem | null>(
        null,
    );
    const [activeMenu, setActiveMenu] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const groups = useMemo(() => groupPinnedMessages(pinned), [pinned]);

    const handleOpenMessage = useCallback(
        (messageUuid: string) => {
            router.push(
                `${basePath}/${chatUuid}?message=${encodeURIComponent(messageUuid)}`,
            );
        },
        [router, basePath, chatUuid],
    );

    const handleUnpin = useCallback(
        async (item: PinnedMessageItem) => {
            if (unpinning) return;

            setUnpinning(item.uuid);
            setActiveMenu(null);
            setError(null);

            try {
                const response = await fetch(
                    `/api/chat/messages/${item.uuid}/pin?scope=${item.scope}`,
                    {
                        method: "DELETE",
                    },
                );

                const data = await response.json().catch(() => null);

                if (!response.ok) {
                    throw new Error(
                        data?.error || "Не удалось открепить сообщение",
                    );
                }

                setPinned((current) =>
                    current.filter(
                        (entry) =>
                            !(
                                entry.uuid === item.uuid &&
                                entry.scope === item.scope
                            ),
                    ),
                );

                router.refresh();
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Не удалось открепить сообщение",
                );
            } finally {
                setUnpinning(null);
            }
        },
        [unpinning, router],
    );

    const handleForward = useCallback(
        async (targetChatUuids: string[]) => {
            if (!forwarding) return;

            setError(null);

            const response = await fetch(
                `/api/chat/messages/${forwarding.uuid}/forward`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ targetChatUuids }),
                },
            );

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(
                    data?.error || "Не удалось переслать сообщение",
                );
            }

            setForwarding(null);
            setActiveMenu(null);
            router.refresh();
        },
        [forwarding, router],
    );

    return (
        <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-7">
                <header className="mb-6">
                    <button
                        type="button"
                        onClick={() => router.push(`${basePath}/${chatUuid}`)}
                        className="
              mb-5 inline-flex items-center gap-2
              text-sm text-(--text-secondary)
              transition-colors hover:text-(--accent)
            "
                    >
                        <ArrowLeft size={18} />
                        Назад в чат
                    </button>

                    <div className="flex items-center gap-3">
                        <div
                            className="
                flex h-11 w-11 shrink-0 items-center justify-center
                rounded-2xl bg-(--accent-dim) text-(--accent)
              "
                        >
                            <Pin size={21} />
                        </div>

                        <div className="min-w-0">
                            <h1 className="text-xl font-semibold text-(--text)">
                                Закреплённые сообщения
                            </h1>
                            <p className="mt-0.5 truncate text-sm text-(--text-muted)">
                                {chatName}
                            </p>
                        </div>

                        <span
                            className="
                ml-auto shrink-0 rounded-full
                bg-(--bg-elevated) px-3 py-1
                text-sm font-medium text-(--text-secondary)
              "
                        >
                            {pinned.length}
                        </span>
                    </div>
                </header>

                {error && (
                    <div
                        role="alert"
                        className="
              mb-4 rounded-xl border border-red-500/20
              bg-red-500/10 px-4 py-3 text-sm text-red-500
            "
                    >
                        {error}
                    </div>
                )}

                {pinned.length === 0 ? (
                    <div
                        className="
              flex flex-col items-center justify-center
              rounded-2xl border border-(--border)
              bg-(--bg-card) px-5 py-16 text-center
            "
                    >
                        <div
                            className="
                mb-4 flex h-14 w-14 items-center justify-center
                rounded-full bg-(--bg-elevated)
                text-(--text-muted)
              "
                        >
                            <Pin size={25} />
                        </div>

                        <h2 className="font-medium text-(--text)">
                            Нет закреплённых сообщений
                        </h2>

                        <p className="mt-2 max-w-sm text-sm text-(--text-muted)">
                            Закреплённые сообщения будут отображаться здесь.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {groups.map((group) => (
                            <section key={group.key}>
                                <div className="sticky top-0 z-10 mb-2 flex justify-center py-1">
                                    <span
                                        className="
                      rounded-full bg-(--bg-elevated)
                      px-3 py-1 text-xs font-medium
                      text-(--text-secondary)
                      shadow-sm
                    "
                                    >
                                        {group.label}
                                    </span>
                                </div>

                                <div className="overflow-visible rounded-2xl border border-(--border) bg-(--bg-card)">
                                    {group.items.map((item, index) => {
                                        const message = item.message;
                                        const isUnpinning =
                                            unpinning === item.uuid;
                                        const menuKey = `${item.uuid}-${item.scope}`;
                                        const isMenuOpen =
                                            activeMenu === menuKey;

                                        return (
                                            <div
                                                key={menuKey}
                                                className={`
                          group flex items-start gap-3 px-4 py-4
                          transition-colors hover:bg-(--bg-hover)
                          ${index > 0 ? "border-t border-(--border)" : ""}
                        `}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleOpenMessage(
                                                            item.uuid,
                                                        )
                                                    }
                                                    className="
                            flex min-w-0 flex-1 items-start gap-3
                            text-left
                          "
                                                >
                                                    <div
                                                        className="
                              mt-0.5 flex h-10 w-10 shrink-0
                              items-center justify-center rounded-xl
                              bg-(--accent-dim) text-(--accent)
                            "
                                                    >
                                                        <AttachmentIcon
                                                            item={item}
                                                        />
                                                    </div>

                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                            <span className="truncate text-sm font-semibold text-(--text)">
                                                                {getAuthorName(
                                                                    message,
                                                                )}
                                                            </span>

                                                            <span className="text-xs text-(--text-muted)">
                                                                {formatTime(
                                                                    message.created_at,
                                                                )}
                                                            </span>
                                                        </div>

                                                        <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm text-(--text-secondary)">
                                                            {getMessagePreview(
                                                                item,
                                                            )}
                                                        </p>

                                                        {message.attachments
                                                            .length > 0 && (
                                                            <p className="mt-2 flex items-center gap-1.5 text-xs text-(--text-muted)">
                                                                <Paperclip
                                                                    size={13}
                                                                />
                                                                {
                                                                    message
                                                                        .attachments
                                                                        .length
                                                                }{" "}
                                                                {message
                                                                    .attachments
                                                                    .length ===
                                                                1
                                                                    ? "вложение"
                                                                    : message
                                                                            .attachments
                                                                            .length <
                                                                        5
                                                                      ? "вложения"
                                                                      : "вложений"}
                                                            </p>
                                                        )}

                                                        <div className="mt-2 flex items-center gap-1.5">
                                                            <Pin
                                                                size={12}
                                                                className="text-(--accent)"
                                                            />
                                                            <span className="text-xs text-(--text-muted)">
                                                                {item.scope ===
                                                                "everyone"
                                                                    ? "Закреплено для всех"
                                                                    : "Закреплено только для вас"}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </button>

                                                <div className="relative shrink-0">
                                                    <button
                                                        type="button"
                                                        disabled={Boolean(
                                                            unpinning,
                                                        )}
                                                        onClick={() => {
                                                            setActiveMenu(
                                                                (current) =>
                                                                    current ===
                                                                    menuKey
                                                                        ? null
                                                                        : menuKey,
                                                            );
                                                        }}
                                                        aria-label="Действия с сообщением"
                                                        aria-expanded={
                                                            isMenuOpen
                                                        }
                                                        title="Действия"
                                                        className="
                              mt-1 flex h-9 w-9 items-center
                              justify-center rounded-xl
                              text-(--text-muted)
                              transition-colors
                              hover:bg-(--bg-elevated)
                              hover:text-(--text)
                              disabled:opacity-50
                            "
                                                    >
                                                        {isUnpinning ? (
                                                            <Loader2
                                                                size={17}
                                                                className="animate-spin"
                                                            />
                                                        ) : (
                                                            <MoreHorizontal
                                                                size={19}
                                                            />
                                                        )}
                                                    </button>

                                                    {isMenuOpen && (
                                                        <div
                                                            className="
                                absolute right-0 top-full z-30 mt-1
                                min-w-48 overflow-hidden rounded-xl
                                border border-(--border)
                                bg-(--bg-card) p-1 shadow-xl
                              "
                                                        >
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setActiveMenu(
                                                                        null,
                                                                    );
                                                                    setForwarding(
                                                                        item,
                                                                    );
                                                                }}
                                                                className="
                                  flex w-full items-center gap-2.5
                                  rounded-lg px-3 py-2.5 text-left
                                  text-sm text-(--text)
                                  transition-colors
                                  hover:bg-(--bg-hover)
                                "
                                                            >
                                                                <Forward
                                                                    size={16}
                                                                    className="text-(--text-muted)"
                                                                />
                                                                Переслать
                                                            </button>

                                                            <button
                                                                type="button"
                                                                disabled={Boolean(
                                                                    unpinning,
                                                                )}
                                                                onClick={() =>
                                                                    handleUnpin(
                                                                        item,
                                                                    )
                                                                }
                                                                className="
                                  flex w-full items-center gap-2.5
                                  rounded-lg px-3 py-2.5 text-left
                                  text-sm text-red-500
                                  transition-colors
                                  hover:bg-red-500/10
                                  disabled:opacity-50
                                "
                                                            >
                                                                <PinOff
                                                                    size={16}
                                                                />
                                                                Открепить
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </div>

            {forwarding && (
                <ForwardDialog
                    chats={chats.filter((chat) => chat.uuid !== chatUuid)}
                    currentUserUuid={currentUserUuid}
                    onCloseAction={() => setForwarding(null)}
                    onForwardAction={handleForward}
                />
            )}
        </div>
    );
}

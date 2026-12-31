"use client";

import {
    useState,
    useCallback,
    useEffect,
    useRef,
    type Dispatch,
    type SetStateAction,
} from "react";
import { useRouter } from "next/navigation";
import { ChatList } from "./ChatList";
import { NewChatDialog } from "./NewChatDialog";
import { ChatContextMenu } from "./ChatContextMenu";
import {
    useChatSocket,
    type NewMessageHandler,
    type MessageReadHandler,
} from "@/hooks/useChatSocket";
import { usePresence } from "@/hooks/usePresence";
import type { ChatListItem } from "@/lib/db/chat";

function sortChats(items: ChatListItem[]): ChatListItem[] {
    return [...items].sort((a, b) => {
        const pinOrder =
            Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned));

        if (pinOrder !== 0) return pinOrder;

        const aTime = a.last_message_at
            ? new Date(a.last_message_at).getTime()
            : 0;

        const bTime = b.last_message_at
            ? new Date(b.last_message_at).getTime()
            : 0;

        return bTime - aTime;
    });
}

export function ChatListSidebar({
    initialChats,
    currentUserUuid,
    basePath,
}: {
    initialChats: ChatListItem[];
    currentUserUuid: string;
    basePath: string;
}) {
    const router = useRouter();

    const [chats, setChatsState] = useState(initialChats);
    const chatsRef = useRef<ChatListItem[]>(initialChats);

    const [typingByChat, setTypingByChat] = useState<Record<string, string[]>>(
        {},
    );

    const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
        new Map(),
    );

    const { isOnline } = usePresence(currentUserUuid);

    const setChats = useCallback<Dispatch<SetStateAction<ChatListItem[]>>>(
        (value) => {
            const next =
                typeof value === "function" ? value(chatsRef.current) : value;

            // Ref обновляется синхронно, до следующего рендера.
            chatsRef.current = next;
            setChatsState(next);
        },
        [],
    );

    const [showNewDialog, setShowNewDialog] = useState(false);

    const [menu, setMenu] = useState<{
        chat: ChatListItem;
        x: number;
        y: number;
    } | null>(null);

    // Защита от перезаписи свежих Socket.IO-событий
    // результатом старого HTTP-запроса.
    const messageRevisionRef = useRef(0);
    const refreshRequestRef = useRef(0);

    const refreshChats = useCallback(async () => {
        const requestId = ++refreshRequestRef.current;
        const revisionAtStart = messageRevisionRef.current;

        try {
            const response = await fetch("/api/chat/chats", {
                cache: "no-store",
            });

            if (!response.ok) return;

            const data = await response.json();

            if (
                requestId !== refreshRequestRef.current ||
                revisionAtStart !== messageRevisionRef.current
            ) {
                return;
            }

            setChats(sortChats(data.data ?? []));
        } catch (error) {
            console.error("[ChatListSidebar] refreshChats error:", error);
        }
    }, [setChats]);

    useEffect(() => {
        void refreshChats();
    }, [currentUserUuid, refreshChats]);

    // ----------------------------------------------------
    // New messages
    // ----------------------------------------------------

    const handleNewMessage = useCallback<NewMessageHandler>(
        (msg) => {
            if (!msg?.uuid || !msg.chat_uuid) return;

            const isMine = msg.user?.uuid === currentUserUuid;
            const createdAt = new Date(msg.created_at);

            if (Number.isNaN(createdAt.getTime())) {
                console.warn("[ChatListSidebar] invalid message date:", msg);
                return;
            }

            messageRevisionRef.current += 1;

            const currentChat = chatsRef.current.find(
                (chat) => chat.uuid === msg.chat_uuid,
            );

            // Чат отсутствует в локальном списке:
            // возможно, пользователя только что добавили в него.
            if (!currentChat) {
                void refreshChats();
                return;
            }

            setChats((prev) => {
                const index = prev.findIndex(
                    (chat) => chat.uuid === msg.chat_uuid,
                );

                if (index === -1) return prev;

                const chat = prev[index];

                // Не позволяем старому событию вернуть более раннее
                // последнее сообщение в списке.
                const currentLastMessageAt = chat.last_message_at
                    ? new Date(chat.last_message_at).getTime()
                    : 0;

                if (
                    currentLastMessageAt > 0 &&
                    createdAt.getTime() < currentLastMessageAt
                ) {
                    return prev;
                }

                const nextUser =
                    msg.kind === "system" || msg.kind === "status_change"
                        ? (msg.user ?? chat.last_message?.user ?? null)
                        : (msg.user ?? null);

                const updatedChat: ChatListItem = {
                    ...chat,
                    last_message_at: createdAt,
                    last_message: {
                        content: msg.content,
                        kind: msg.kind as
                            "text" | "file" | "system" | "status_change",
                        created_at: createdAt,
                        user: nextUser,
                        attachments: msg.attachments ?? [],
                        forwarded_from_message_uuid:
                            msg.forwarded_from_message_uuid ?? null,
                        forwarded_from_chat_uuid:
                            msg.forwarded_from_chat_uuid ?? null,
                        forwarded_from_user_uuid:
                            msg.forwarded_from_user_uuid ?? null,
                    },
                    unread_count: isMine
                        ? chat.unread_count
                        : chat.unread_count + 1,
                };

                const next = [...prev];
                next[index] = updatedChat;

                return sortChats(next);
            });
        },
        [currentUserUuid, refreshChats, setChats],
    );

    // ----------------------------------------------------
    // Read receipts
    // ----------------------------------------------------

    const handleRead = useCallback<MessageReadHandler>(
        (payload) => {
            if (payload.userUuid !== currentUserUuid) return;

            // Тот же пользователь прочитал чат в другой вкладке
            // или на другом устройстве.
            setChats((prev) =>
                prev.map((chat) =>
                    chat.uuid === payload.chatUuid
                        ? { ...chat, unread_count: 0 }
                        : chat,
                ),
            );
        },
        [currentUserUuid, setChats],
    );

    // ----------------------------------------------------
    // Chat events
    // ----------------------------------------------------

    const handleChatRemoved = useCallback(
        (payload: { event: "chat:removed"; chatUuid: string }) => {
            setChats((prev) =>
                prev.filter((chat) => chat.uuid !== payload.chatUuid),
            );

            // Удаляем индикаторы печати и связанные таймеры.
            const timerPrefix = `${payload.chatUuid}:`;

            for (const [key, timer] of typingTimersRef.current) {
                if (key.startsWith(timerPrefix)) {
                    clearTimeout(timer);
                    typingTimersRef.current.delete(key);
                }
            }

            setTypingByChat((prev) => {
                if (!(payload.chatUuid in prev)) return prev;

                const next = { ...prev };
                delete next[payload.chatUuid];
                return next;
            });

            if (
                typeof window !== "undefined" &&
                window.location.pathname.includes(payload.chatUuid)
            ) {
                router.push(basePath);
            }
        },
        [router, basePath, setChats],
    );

    const handleChatUpdated = useCallback(
        (payload: {
            event: "chat:updated";
            chatUuid: string;
            patch: Partial<{
                is_muted: boolean;
                is_pinned: boolean;
            }>;
        }) => {
            setChats((prev) =>
                sortChats(
                    prev.map((chat) =>
                        chat.uuid === payload.chatUuid
                            ? { ...chat, ...payload.patch }
                            : chat,
                    ),
                ),
            );
        },
        [setChats],
    );

    const handleChatCreated = useCallback(() => {
        void refreshChats();
    }, [refreshChats]);

    // ----------------------------------------------------
    // Typing indicator для списка чатов
    // ----------------------------------------------------

    const handleTyping = useCallback(
        (payload: { chatUuid: string; userUuid: string; typing: boolean }) => {
            if (
                !payload?.chatUuid ||
                !payload?.userUuid ||
                payload.userUuid === currentUserUuid
            ) {
                return;
            }

            const { chatUuid, userUuid, typing } = payload;
            const timerKey = `${chatUuid}:${userUuid}`;

            const existingTimer = typingTimersRef.current.get(timerKey);

            if (existingTimer) {
                clearTimeout(existingTimer);
                typingTimersRef.current.delete(timerKey);
            }

            setTypingByChat((prev) => {
                const current = prev[chatUuid] ?? [];

                const next = typing
                    ? current.includes(userUuid)
                        ? current
                        : [...current, userUuid]
                    : current.filter((uuid) => uuid !== userUuid);

                if (next.length === 0) {
                    const result = { ...prev };
                    delete result[chatUuid];
                    return result;
                }

                return {
                    ...prev,
                    [chatUuid]: next,
                };
            });

            if (typing) {
                const timer = setTimeout(() => {
                    setTypingByChat((prev) => {
                        const next = (prev[chatUuid] ?? []).filter(
                            (uuid) => uuid !== userUuid,
                        );

                        if (next.length === 0) {
                            const result = { ...prev };
                            delete result[chatUuid];
                            return result;
                        }

                        return {
                            ...prev,
                            [chatUuid]: next,
                        };
                    });

                    typingTimersRef.current.delete(timerKey);
                }, 4000);

                typingTimersRef.current.set(timerKey, timer);
            }
        },
        [currentUserUuid],
    );

    // Очищаем все таймеры при размонтировании компонента.
    useEffect(() => {
        const timers = typingTimersRef.current;

        return () => {
            for (const timer of timers.values()) {
                clearTimeout(timer);
            }

            timers.clear();
        };
    }, []);

    // Список чатов больше не вступает во все комнаты чатов.
    // Все сообщения поступают в user:${currentUserUuid}.
    useChatSocket({
        userUuid: currentUserUuid,
        chatUuids: [],
        onMessageAction: handleNewMessage,
        onReadAction: handleRead,
        onChatRemovedAction: handleChatRemoved,
        onChatUpdatedAction: handleChatUpdated,
        onChatCreatedAction: handleChatCreated,
        onTypingAction: handleTyping,
    });

    // ----------------------------------------------------
    // Create chat
    // ----------------------------------------------------

    function handleCreated(chatUuid: string) {
        setShowNewDialog(false);
        void refreshChats();
        router.push(`${basePath}/${chatUuid}`);
    }

    // ----------------------------------------------------
    // Saved messages
    // ----------------------------------------------------

    async function openSaved() {
        const response = await fetch("/api/chat/chats/saved", {
            method: "POST",
        });

        if (response.ok) {
            const data = await response.json();

            router.push(`${basePath}/${data.data.uuid}`);
            void refreshChats();
        }
    }

    // ----------------------------------------------------
    // Pin
    // ----------------------------------------------------

    async function handlePin(chat: ChatListItem) {
        const next = !chat.is_pinned;

        setChats((prev) =>
            sortChats(
                prev.map((item) =>
                    item.uuid === chat.uuid
                        ? { ...item, is_pinned: next }
                        : item,
                ),
            ),
        );

        const response = await fetch(`/api/chat/chats/${chat.uuid}/pin`, {
            method: "POST",
        });

        if (!response.ok) {
            setChats((prev) =>
                sortChats(
                    prev.map((item) =>
                        item.uuid === chat.uuid
                            ? { ...item, is_pinned: !next }
                            : item,
                    ),
                ),
            );
        } else {
            void refreshChats();
        }
    }

    // ----------------------------------------------------
    // Mute
    // ----------------------------------------------------

    async function handleMute(chat: ChatListItem) {
        const next = !chat.is_muted;

        setChats((prev) =>
            prev.map((item) =>
                item.uuid === chat.uuid ? { ...item, is_muted: next } : item,
            ),
        );

        const response = await fetch(`/api/chat/chats/${chat.uuid}/mute`, {
            method: "POST",
        });

        if (!response.ok) {
            setChats((prev) =>
                prev.map((item) =>
                    item.uuid === chat.uuid
                        ? { ...item, is_muted: !next }
                        : item,
                ),
            );
        } else {
            void refreshChats();
        }
    }

    // ----------------------------------------------------
    // Mark unread
    // ----------------------------------------------------

    async function handleMarkUnread(chat: ChatListItem) {
        setChats((prev) =>
            prev.map((item) =>
                item.uuid === chat.uuid
                    ? {
                          ...item,
                          unread_count: Math.max(item.unread_count, 1),
                      }
                    : item,
            ),
        );

        const response = await fetch(`/api/chat/chats/${chat.uuid}/unread`, {
            method: "POST",
        });

        if (!response.ok) {
            setChats((prev) =>
                prev.map((item) =>
                    item.uuid === chat.uuid
                        ? { ...item, unread_count: chat.unread_count }
                        : item,
                ),
            );
        }
    }

    // ----------------------------------------------------
    // Mark read
    // ----------------------------------------------------

    async function handleMarkRead(chat: ChatListItem) {
        setChats((prev) =>
            prev.map((item) =>
                item.uuid === chat.uuid ? { ...item, unread_count: 0 } : item,
            ),
        );

        const response = await fetch(`/api/chat/chats/${chat.uuid}/read`, {
            method: "POST",
        });

        if (!response.ok) {
            setChats((prev) =>
                prev.map((item) =>
                    item.uuid === chat.uuid
                        ? { ...item, unread_count: chat.unread_count }
                        : item,
                ),
            );
        }
    }

    // ----------------------------------------------------
    // Delete
    // ----------------------------------------------------

    async function handleDelete(
        chat: ChatListItem,
        scope: "self" | "everyone",
    ) {
        const label =
            scope === "everyone"
                ? `Удалить чат «${chat.name ?? "без названия"}» у всех?`
                : `Удалить чат «${chat.name ?? "без названия"}» у себя?`;

        if (!confirm(label)) return;

        const response = await fetch(
            `/api/chat/chats/${chat.uuid}?scope=${scope}`,
            { method: "DELETE" },
        );

        if (response.ok) {
            setChats((prev) => prev.filter((item) => item.uuid !== chat.uuid));

            if (
                typeof window !== "undefined" &&
                window.location.pathname.includes(chat.uuid)
            ) {
                router.push(basePath);
            }
        } else {
            const data = await response.json().catch(() => ({}));

            alert(
                typeof data.error === "string"
                    ? data.error
                    : "Не удалось удалить чат",
            );
        }
    }

    // ----------------------------------------------------
    // Leave
    // ----------------------------------------------------

    async function handleLeave(chat: ChatListItem) {
        if (!confirm(`Покинуть чат «${chat.name ?? "без названия"}»?`)) {
            return;
        }

        const response = await fetch(`/api/chat/chats/${chat.uuid}/leave`, {
            method: "POST",
        });

        if (response.ok) {
            setChats((prev) => prev.filter((item) => item.uuid !== chat.uuid));

            if (
                typeof window !== "undefined" &&
                window.location.pathname.includes(chat.uuid)
            ) {
                router.push(basePath);
            }
        } else {
            const data = await response.json().catch(() => ({}));

            alert(
                typeof data.error === "string"
                    ? data.error
                    : "Не удалось покинуть чат",
            );
        }
    }

    // ----------------------------------------------------
    // Chat click
    // ----------------------------------------------------

    function handleChatClick(chat: ChatListItem) {
        if (chat.unread_count > 0) {
            setChats((prev) =>
                prev.map((item) =>
                    item.uuid === chat.uuid
                        ? { ...item, unread_count: 0 }
                        : item,
                ),
            );
        }
    }

    // Контекстное меню использует актуальный объект чата.
    const menuChat = menu
        ? (chats.find((chat) => chat.uuid === menu.chat.uuid) ?? menu.chat)
        : null;

    // ----------------------------------------------------
    // Render
    // ----------------------------------------------------

    return (
        <>
            <ChatList
                chats={chats}
                currentUserUuid={currentUserUuid}
                basePath={basePath}
                typingByChat={typingByChat}
                isOnlineAction={isOnline}
                onNewChatAction={() => setShowNewDialog(true)}
                onSavedAction={openSaved}
                onContextMenuAction={(chat, x, y) => setMenu({ chat, x, y })}
                onChatClickAction={handleChatClick}
            />

            {showNewDialog && (
                <NewChatDialog
                    currentUserUuid={currentUserUuid}
                    onCloseAction={() => setShowNewDialog(false)}
                    onCreatedAction={handleCreated}
                />
            )}

            {menu && menuChat && (
                <ChatContextMenu
                    chat={menuChat}
                    x={menu.x}
                    y={menu.y}
                    onCloseAction={() => setMenu(null)}
                    onPinAction={() => handlePin(menuChat)}
                    onMuteAction={() => handleMute(menuChat)}
                    onMarkReadAction={() => handleMarkRead(menuChat)}
                    onMarkUnreadAction={() => handleMarkUnread(menuChat)}
                    onDeleteAction={(scope) => handleDelete(menuChat, scope)}
                    onLeaveAction={() => handleLeave(menuChat)}
                />
            )}
        </>
    );
}

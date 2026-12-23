"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChatWindow } from "./ChatWindow";
import { ChatAttachmentsPanel } from "./ChatAttachmentsPanel";
import { ForwardDialog } from "./ForwardDialog";
import { usePresence } from "@/hooks/usePresence";
import { MediaPreviewModal, type PreviewFile } from "./MediaPreviewModal";
import {
    useChatSocket,
    type NewMessageHandler,
    type TypingHandler,
    type MessageReadHandler,
    type MessageEditedPayload,
    type MessagePinnedPayload,
    type MessageUnpinnedPayload,
} from "@/hooks/useChatSocket";
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { getSocket } from "@/lib/socket-client";
import type {
    ChatListItem as ChatListItemType,
    ChatMessageItem,
    PinnedMessageItem,
} from "@/lib/db/chat";

type Chat = {
    uuid: string;
    kind: string;
    name: string | null;
    members: Array<{
        uuid: string;
        user: {
            uuid: string;
            full_name: string | null;
            username: string | null;
            avatar_url: string | null;
        };
    }>;
    ticket: { uuid: string; title: string } | null;
};

function mergeMessages(
    current: ChatMessageItem[],
    incoming: ChatMessageItem[],
): ChatMessageItem[] {
    const map = new Map<string, ChatMessageItem>();

    for (const message of current) {
        if (message?.uuid) {
            map.set(message.uuid, message);
        }
    }

    for (const message of incoming) {
        if (message?.uuid) {
            map.set(message.uuid, {
                ...map.get(message.uuid),
                ...message,
            } as ChatMessageItem);
        }
    }

    return [...map.values()].sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;

        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;

        return timeA - timeB;
    });
}

export function ChatView({
    chat,
    currentUserUuid,
    initialMessages,
    basePath,
    isAdmin = false,
}: {
    chat: Chat;
    currentUserUuid: string;
    initialMessages: ChatMessageItem[];
    basePath: string;
    isAdmin?: boolean;
}) {
    const router = useRouter();

    const [messages, setMessagesState] =
        useState<ChatMessageItem[]>(initialMessages);

    const [typingUsers, setTypingUsers] = useState<string[]>([]);
    const [replyTo, setReplyTo] = useState<ChatMessageItem | null>(null);
    const [editing, setEditing] = useState<ChatMessageItem | null>(null);
    const [forwarding, setForwarding] = useState<ChatMessageItem | null>(null);
    const [pinned, setPinned] = useState<PinnedMessageItem[]>([]);
    const [chatList, setChatList] = useState<ChatListItemType[]>([]);
    const [readOnly, setReadOnly] = useState(false);
    const [attachmentsOpen, setAttachmentsOpen] = useState(false);
    const [previewFiles, setPreviewFiles] = useState<PreviewFile[]>([]);
    const [previewIndex, setPreviewIndex] = useState<number>(-1);

    const isSaved = chat.kind === "saved";

    // Ref используется для доступа к актуальным сообщениям
    // без ожидания следующего React-render.
    const messagesRef = useRef<ChatMessageItem[]>(initialMessages);

    const setMessages = useCallback<
        React.Dispatch<React.SetStateAction<ChatMessageItem[]>>
    >((value) => {
        const next =
            typeof value === "function" ? value(messagesRef.current) : value;

        messagesRef.current = next;
        setMessagesState(next);
    }, []);

    // Синхронизация ref при любых изменениях state.
    useEffect(() => {
        messagesRef.current = messages;
    }, [messages]);

    const pinnedUuids = useMemo(
        () => new Set(pinned.map((p) => p.message.uuid)),
        [pinned],
    );

    const addMessages = useCallback(
        (prev: ChatMessageItem[], incoming: ChatMessageItem[]) => {
            return mergeMessages(prev, incoming);
        },
        [],
    );

    const { signalTyping } = useTypingIndicator(currentUserUuid, chat.uuid);

    const { isOnline } = usePresence(currentUserUuid);

    const typingTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
        new Map(),
    );

    useEffect(() => {
        const typingTimers = typingTimersRef.current;

        return () => {
            for (const timer of typingTimers.values()) {
                clearTimeout(timer);
            }

            typingTimers.clear();
        };
    }, [chat.uuid]);

    // ----------------------------------------------------
    // Read receipts
    // ----------------------------------------------------

    const markReadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const lastMarkedCountRef = useRef(0);

    const markAsRead = useCallback(() => {
        if (isSaved) return;

        if (
            typeof document !== "undefined" &&
            (!document.hasFocus() || document.visibilityState !== "visible")
        ) {
            return;
        }

        const currentCount = messagesRef.current.length;

        if (
            currentCount <= lastMarkedCountRef.current &&
            lastMarkedCountRef.current > 0
        ) {
            return;
        }

        if (markReadTimerRef.current) {
            clearTimeout(markReadTimerRef.current);
        }

        markReadTimerRef.current = setTimeout(async () => {
            try {
                const response = await fetch(
                    `/api/chat/chats/${chat.uuid}/read`,
                    { method: "POST" },
                );

                if (response.ok) {
                    lastMarkedCountRef.current = messagesRef.current.length;
                }
            } catch (error) {
                console.error("[chat] markAsRead error:", error);
            } finally {
                markReadTimerRef.current = null;
            }
        }, 400);
    }, [chat.uuid, isSaved]);

    useEffect(() => {
        lastMarkedCountRef.current = 0;

        if (!isSaved) {
            markAsRead();
        }

        return () => {
            if (markReadTimerRef.current) {
                clearTimeout(markReadTimerRef.current);
                markReadTimerRef.current = null;
            }
        };
    }, [chat.uuid, isSaved, markAsRead]);

    useEffect(() => {
        const onFocus = () => markAsRead();

        const onVisible = () => {
            if (document.visibilityState === "visible") {
                markAsRead();
            }
        };

        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", onVisible);

        return () => {
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [markAsRead]);

    // ----------------------------------------------------
    // Recover missed messages
    // ----------------------------------------------------

    const refreshMessages = useCallback(async () => {
        try {
            const response = await fetch(
                `/api/chat/chats/${chat.uuid}/messages?limit=50`,
                {
                    method: "GET",
                    cache: "no-store",
                },
            );

            if (!response.ok) return;

            const data = await response.json();

            if (!Array.isArray(data.data)) return;

            const incoming = data.data as ChatMessageItem[];

            setMessages((prev) => mergeMessages(prev, incoming));

            if (
                typeof document !== "undefined" &&
                document.hasFocus() &&
                document.visibilityState === "visible"
            ) {
                markAsRead();
            }
        } catch (error) {
            console.error("[chat] refreshMessages error:", error);
        }
    }, [chat.uuid, markAsRead, setMessages]);

    useEffect(() => {
        const socket = getSocket(currentUserUuid);

        const handleConnect = () => {
            console.log("[chat] socket reconnected, refreshing:", chat.uuid);
            void refreshMessages();
        };

        const handleFocus = () => {
            void refreshMessages();
        };

        const handleVisible = () => {
            if (document.visibilityState === "visible") {
                void refreshMessages();
            }
        };

        socket.on("connect", handleConnect);
        window.addEventListener("focus", handleFocus);
        document.addEventListener("visibilitychange", handleVisible);

        return () => {
            socket.off("connect", handleConnect);
            window.removeEventListener("focus", handleFocus);
            document.removeEventListener("visibilitychange", handleVisible);
        };
    }, [currentUserUuid, chat.uuid, refreshMessages]);

    // ----------------------------------------------------
    // Pinned messages
    // ----------------------------------------------------

    useEffect(() => {
        let cancelled = false;

        fetch(`/api/chat/chats/${chat.uuid}/pinned`, {
            cache: "no-store",
        })
            .then((response) => response.json())
            .then((data) => {
                if (!cancelled) {
                    setPinned(data.data ?? []);
                }
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [chat.uuid]);

    // ----------------------------------------------------
    // Socket events
    // ----------------------------------------------------

    const chatUuids = useMemo(() => [chat.uuid], [chat.uuid]);

    const handleNewMessage = useCallback<NewMessageHandler>(
        (msg) => {
            if (!msg?.uuid) return;
            if (msg.chat_uuid !== chat.uuid) return;

            const incoming: ChatMessageItem = {
                uuid: msg.uuid,
                chat_uuid: msg.chat_uuid,
                kind: msg.kind as ChatMessageItem["kind"],
                content: msg.content,
                reply_to_uuid: msg.reply_to_uuid ?? null,
                edited_at: null,
                deleted_at: null,
                created_at: new Date(msg.created_at),
                user: msg.user,
                attachments: msg.attachments ?? [],
                reactions: [],
                read_receipts: [],
                forwarded_from_message_uuid:
                    msg.forwarded_from_message_uuid ?? null,
                forwarded_from_chat_uuid: msg.forwarded_from_chat_uuid ?? null,
                forwarded_from_user_uuid: msg.forwarded_from_user_uuid ?? null,
            };

            setMessages((prev) => addMessages(prev, [incoming]));

            if (
                typeof document !== "undefined" &&
                document.hasFocus() &&
                document.visibilityState === "visible"
            ) {
                markAsRead();
            }
        },
        [chat.uuid, addMessages, markAsRead, setMessages],
    );

    const handleTyping = useCallback<TypingHandler>(
        (payload) => {
            if (
                payload.chatUuid !== chat.uuid ||
                payload.userUuid === currentUserUuid
            ) {
                return;
            }

            const userUuid = payload.userUuid;
            const existingTimer = typingTimersRef.current.get(userUuid);

            if (existingTimer) {
                clearTimeout(existingTimer);
                typingTimersRef.current.delete(userUuid);
            }

            if (payload.typing) {
                setTypingUsers((prev) =>
                    prev.includes(userUuid) ? prev : [...prev, userUuid],
                );

                const timer = setTimeout(() => {
                    setTypingUsers((prev) =>
                        prev.filter((uuid) => uuid !== userUuid),
                    );

                    typingTimersRef.current.delete(userUuid);
                }, 3000);

                typingTimersRef.current.set(userUuid, timer);
            } else {
                setTypingUsers((prev) =>
                    prev.filter((uuid) => uuid !== userUuid),
                );
            }
        },
        [chat.uuid, currentUserUuid],
    );

    const handleRead = useCallback<MessageReadHandler>(
        (payload) => {
            if (
                payload.chatUuid !== chat.uuid ||
                payload.userUuid === currentUserUuid
            ) {
                return;
            }

            setMessages((prev) =>
                prev.map((message) => {
                    if (message.user?.uuid !== currentUserUuid) {
                        return message;
                    }

                    const hasReceipt = message.read_receipts.some(
                        (receipt) => receipt.user_uuid === payload.userUuid,
                    );

                    if (hasReceipt) return message;

                    return {
                        ...message,
                        read_receipts: [
                            ...message.read_receipts,
                            {
                                user_uuid: payload.userUuid,
                                read_at: new Date(payload.readAt),
                            },
                        ],
                    };
                }),
            );
        },
        [chat.uuid, currentUserUuid, setMessages],
    );

    const handleDeleted = useCallback(
        (payload: {
            messageUuid: string;
            deletedBy?: {
                uuid: string;
                full_name: string | null;
                username: string | null;
            };
        }) => {
            setMessages((prev) =>
                prev.map((message) =>
                    message.uuid === payload.messageUuid && !message.deleted_at
                        ? {
                              ...message,
                              deleted_at: new Date(),
                              content: "",
                              deleted_by: payload.deletedBy ?? null,
                          }
                        : message,
                ),
            );
        },
        [setMessages],
    );

    const handleEdited = useCallback(
        (payload: MessageEditedPayload) => {
            if (payload.message.chat_uuid !== chat.uuid) return;

            setMessages((prev) =>
                prev.map((message) =>
                    message.uuid === payload.message.uuid
                        ? {
                              ...message,
                              ...payload.message,
                              edited_at: new Date(payload.message.edited_at),
                          }
                        : message,
                ),
            );
        },
        [chat.uuid, setMessages],
    );

    const handlePinned = useCallback(
        (payload: MessagePinnedPayload) => {
            if (payload.chatUuid !== chat.uuid) return;

            setPinned((prev) => {
                const filtered = prev.filter(
                    (pin) =>
                        !(
                            pin.scope === "everyone" &&
                            pin.message.uuid === payload.messageUuid
                        ),
                );

                const newPin: PinnedMessageItem = {
                    uuid: payload.messageUuid,
                    scope: "everyone",
                    message: payload.message as unknown as ChatMessageItem,
                    pinned_by: null,
                    pinned_at: new Date(payload.pinnedAt),
                };

                return [newPin, ...filtered];
            });
        },
        [chat.uuid],
    );

    const handleUnpinned = useCallback(
        (payload: MessageUnpinnedPayload) => {
            if (payload.chatUuid !== chat.uuid) return;

            setPinned((prev) =>
                prev.filter(
                    (pin) =>
                        !(
                            pin.scope === "everyone" &&
                            pin.message.uuid === payload.messageUuid
                        ),
                ),
            );
        },
        [chat.uuid],
    );

    const handleChatRemoved = useCallback(
        (payload: { event: "chat:removed"; chatUuid: string }) => {
            if (payload.chatUuid !== chat.uuid) return;

            setReadOnly(true);
            setTimeout(() => router.push(basePath), 100);
        },
        [chat.uuid, router, basePath],
    );

    useChatSocket({
        userUuid: currentUserUuid,
        chatUuids,
        onMessageAction: handleNewMessage,
        onTypingAction: handleTyping,
        onReadAction: handleRead,
        onDeletedAction: handleDeleted,
        onEditedAction: handleEdited,
        onPinnedAction: handlePinned,
        onUnpinnedAction: handleUnpinned,
        onChatRemovedAction: handleChatRemoved,
    });

    // ----------------------------------------------------
    // Send message
    // ----------------------------------------------------

    const handleSend = useCallback(
        async (content: string) => {
            const response = await fetch(
                `/api/chat/chats/${chat.uuid}/messages`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        content,
                        replyToUuid: replyTo?.uuid,
                    }),
                },
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                const message =
                    typeof data.error === "string" ? data.error : "Ошибка";

                if (
                    response.status === 403 ||
                    message.includes("Нет доступа")
                ) {
                    setReadOnly(true);
                    router.push(basePath);
                    return;
                }

                throw new Error(message);
            }

            const data = await response.json();

            if (!data?.data?.uuid) return;

            setMessages((prev) => addMessages(prev, [data.data]));

            lastMarkedCountRef.current = messagesRef.current.length;

            setReplyTo(null);
        },
        [chat.uuid, replyTo, addMessages, router, basePath, setMessages],
    );

    // ----------------------------------------------------
    // Attachments
    // ----------------------------------------------------

    const handleAttach = useCallback(
        async (files: File[], content: string) => {
            const form = new FormData();

            for (const file of files) {
                form.append("files", file);
            }

            form.append("content", content);

            if (replyTo) {
                form.append("replyToUuid", replyTo.uuid);
            }

            const response = await fetch(
                `/api/chat/chats/${chat.uuid}/attachments`,
                {
                    method: "POST",
                    body: form,
                },
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));

                throw new Error(
                    typeof data.error === "string"
                        ? data.error
                        : "Ошибка загрузки",
                );
            }

            const data = await response.json();

            const list = (data?.data ?? []).filter(
                (message: ChatMessageItem) => message?.uuid,
            );

            if (list.length === 0) return;

            setMessages((prev) => addMessages(prev, list));
            setReplyTo(null);
        },
        [chat.uuid, replyTo, addMessages, setMessages],
    );

    // ----------------------------------------------------
    // Edit
    // ----------------------------------------------------

    const handleEditSubmit = useCallback(
        async (messageUuid: string, content: string) => {
            const response = await fetch(`/api/chat/messages/${messageUuid}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ content }),
            });

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));

                throw new Error(
                    typeof data.error === "string" ? data.error : "Ошибка",
                );
            }

            const data = await response.json();

            setMessages((prev) =>
                prev.map((message) =>
                    message.uuid === messageUuid ? data.data : message,
                ),
            );

            setEditing(null);
        },
        [setMessages],
    );

    // ----------------------------------------------------
    // Delete
    // ----------------------------------------------------

    const handleDelete = useCallback(
        async (message: ChatMessageItem, scope: "self" | "everyone") => {
            try {
                const response = await fetch(
                    `/api/chat/messages/${message.uuid}?scope=${scope}`,
                    { method: "DELETE" },
                );

                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));

                    alert(
                        typeof data.error === "string"
                            ? data.error
                            : "Не удалось удалить",
                    );

                    return;
                }

                if (scope === "self") {
                    setMessages((prev) =>
                        prev.filter((item) => item.uuid !== message.uuid),
                    );
                } else {
                    setMessages((prev) =>
                        prev.map((item) =>
                            item.uuid === message.uuid && !item.deleted_at
                                ? {
                                      ...item,
                                      deleted_at: new Date(),
                                      content: "",
                                      deleted_by: {
                                          uuid: currentUserUuid,
                                          full_name: null,
                                          username: null,
                                      },
                                  }
                                : item,
                        ),
                    );
                }
            } catch (error) {
                console.error("[chat] delete error:", error);
            }
        },
        [currentUserUuid, setMessages],
    );

    // ----------------------------------------------------
    // Forward
    // ----------------------------------------------------

    const openForward = useCallback(
        async (message: ChatMessageItem) => {
            setForwarding(message);

            if (chatList.length === 0) {
                const response = await fetch("/api/chat/chats");

                if (response.ok) {
                    const data = await response.json();
                    setChatList(data.data ?? []);
                }
            }
        },
        [chatList.length],
    );

    const handleForward = useCallback(
        async (targetUuids: string[]) => {
            if (!forwarding) return;

            const response = await fetch(
                `/api/chat/messages/${forwarding.uuid}/forward`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        targetChatUuids: targetUuids,
                    }),
                },
            );

            if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(
                    typeof data.error === "string"
                        ? data.error
                        : "Не удалось переслать сообщение",
                );
            }

            setForwarding(null);
        },
        [forwarding],
    );

    // ----------------------------------------------------
    // Copy
    // ----------------------------------------------------

    const handleCopy = useCallback((message: ChatMessageItem) => {
        navigator.clipboard.writeText(message.content).catch(() => {});
    }, []);

    // ----------------------------------------------------
    // Reactions
    // ----------------------------------------------------

    const handleReact = useCallback(
        async (message: ChatMessageItem, emoji: string) => {
            const response = await fetch(
                `/api/chat/messages/${message.uuid}/reactions`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ emoji }),
                },
            );

            if (!response.ok) return;

            const data = await response.json();

            setMessages((prev) =>
                prev.map((item) =>
                    item.uuid === message.uuid
                        ? { ...item, reactions: data.data }
                        : item,
                ),
            );
        },
        [setMessages],
    );

    // ----------------------------------------------------
    // Pin / unpin
    // ----------------------------------------------------

    const handlePin = useCallback(
        async (message: ChatMessageItem, scope: "self" | "everyone") => {
            try {
                const response = await fetch(
                    `/api/chat/messages/${message.uuid}/pin`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ scope }),
                    },
                );

                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));

                    alert(
                        typeof data.error === "string"
                            ? data.error
                            : "Не удалось закрепить",
                    );

                    return;
                }

                const data = await response.json();

                setPinned((prev) => {
                    const filtered = prev.filter(
                        (pin) =>
                            !(
                                pin.scope === scope &&
                                pin.message.uuid === message.uuid
                            ),
                    );

                    return [data.data, ...filtered];
                });
            } catch (error) {
                console.error("[chat] pin error:", error);
            }
        },
        [],
    );

    const handleUnpin = useCallback(
        async (messageUuid: string, scope: "self" | "everyone") => {
            try {
                const response = await fetch(
                    `/api/chat/messages/${messageUuid}/pin?scope=${scope}`,
                    { method: "DELETE" },
                );

                if (!response.ok) return;

                setPinned((prev) =>
                    prev.filter(
                        (pin) =>
                            !(
                                pin.scope === scope &&
                                pin.message.uuid === messageUuid
                            ),
                    ),
                );
            } catch (error) {
                console.error("[chat] unpin error:", error);
            }
        },
        [],
    );

    // ----------------------------------------------------
    // Jump to message
    // ----------------------------------------------------

    const handleJumpToPinned = useCallback((messageUuid: string) => {
        const element = document.querySelector(
            `[data-message-uuid="${messageUuid}"]`,
        ) as HTMLElement | null;

        if (!element) return;

        element.scrollIntoView({
            behavior: "smooth",
            block: "center",
        });

        element.classList.add("ring-2", "ring-(--accent)", "rounded-2xl");

        setTimeout(() => {
            element.classList.remove(
                "ring-2",
                "ring-(--accent)",
                "rounded-2xl",
            );
        }, 1500);
    }, []);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const messageUuid = params.get("message");

        if (!messageUuid) return;

        let attempts = 0;
        let timer: ReturnType<typeof setTimeout>;

        const tryJump = () => {
            const element = document.querySelector(
                `[data-message-uuid="${messageUuid}"]`,
            );

            if (element) {
                handleJumpToPinned(messageUuid);

                const url = new URL(window.location.href);
                url.searchParams.delete("message");

                window.history.replaceState(
                    window.history.state,
                    "",
                    `${url.pathname}${url.search}${url.hash}`,
                );

                return;
            }

            attempts += 1;

            if (attempts < 20) {
                timer = setTimeout(tryJump, 100);
            }
        };

        timer = setTimeout(tryJump, 100);

        return () => clearTimeout(timer);
    }, [handleJumpToPinned]);

    const jumpToMessage = useCallback((messageUuid: string) => {
        const isDesktop =
            typeof window !== "undefined" && window.innerWidth >= 1024;

        if (!isDesktop) {
            setAttachmentsOpen(false);
        }

        const scroll = () => {
            const element = document.querySelector(
                `[data-message-uuid="${messageUuid}"]`,
            ) as HTMLElement | null;

            if (!element) return;

            element.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });

            element.classList.add("ring-2", "ring-(--accent)", "rounded-2xl");

            setTimeout(() => {
                element.classList.remove(
                    "ring-2",
                    "ring-(--accent)",
                    "rounded-2xl",
                );
            }, 1500);
        };

        if (!isDesktop) {
            requestAnimationFrame(scroll);
        } else {
            scroll();
        }
    }, []);

    // ----------------------------------------------------
    // Chat navigation
    // ----------------------------------------------------

    const handleChatInfo = useCallback(() => {
        router.push(`${basePath}/${chat.uuid}/info`);
    }, [router, basePath, chat.uuid]);

    const handleChatSettings = useCallback(() => {
        router.push(`${basePath}/${chat.uuid}/settings`);
    }, [router, basePath, chat.uuid]);

    const handleOpenPinned = useCallback(() => {
        router.push(`${basePath}/${chat.uuid}/pinned`);
    }, [router, basePath, chat.uuid]);

    const handleLeaveChat = useCallback(async () => {
        if (!confirm("Покинуть чат?")) return;

        const response = await fetch(`/api/chat/chats/${chat.uuid}/leave`, {
            method: "POST",
        });

        if (response.ok) {
            router.push(basePath);
        } else {
            alert("Не удалось покинуть чат");
        }
    }, [router, basePath, chat.uuid]);

    const handleDeleteChat = useCallback(async () => {
        if (!confirm("Удалить чат? Действие необратимо.")) {
            return;
        }

        const response = await fetch(`/api/chat/chats/${chat.uuid}`, {
            method: "DELETE",
        });

        if (response.ok) {
            router.push(basePath);
        } else {
            alert("Не удалось удалить чат");
        }
    }, [router, basePath, chat.uuid]);

    // ----------------------------------------------------
    // Media preview
    // ----------------------------------------------------

    const openPreview = useCallback(
        (file: PreviewFile, allFiles: PreviewFile[]) => {
            setPreviewFiles(allFiles);

            const index = allFiles.findIndex((item) => item.uuid === file.uuid);

            setPreviewIndex(index >= 0 ? index : 0);
        },
        [],
    );

    const closePreview = useCallback(() => {
        setPreviewIndex(-1);
        setPreviewFiles([]);
    }, []);

    const navigatePreview = useCallback((index: number) => {
        setPreviewIndex(index);
    }, []);

    // ----------------------------------------------------
    // Render
    // ----------------------------------------------------

    return (
        <>
            <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
                <div className="flex-1 min-w-0 flex flex-col">
                    <ChatWindow
                        chat={chat}
                        currentUserUuid={currentUserUuid}
                        isAdmin={isAdmin}
                        isOnlineAction={isOnline}
                        messages={messages}
                        onSendMessageAction={handleSend}
                        onTypingAction={signalTyping}
                        typingUsers={typingUsers}
                        replyTo={replyTo}
                        onReplyAction={setReplyTo}
                        onCancelReplyAction={() => setReplyTo(null)}
                        editing={editing}
                        onEditAction={setEditing}
                        onCancelEditAction={() => setEditing(null)}
                        onEditSubmitAction={handleEditSubmit}
                        onDeleteAction={handleDelete}
                        onCopyAction={handleCopy}
                        onReactAction={handleReact}
                        onForwardAction={openForward}
                        onPinAction={handlePin}
                        onAttachAction={handleAttach}
                        onChatInfoAction={handleChatInfo}
                        onChatSettingsAction={handleChatSettings}
                        onChatLeaveAction={handleLeaveChat}
                        onChatDeleteAction={handleDeleteChat}
                        onPreviewFileAction={openPreview}
                        onOpenPinnedAction={handleOpenPinned}
                        inputDisabled={readOnly}
                        pinned={pinned}
                        pinnedUuids={pinnedUuids}
                        onJumpToPinnedAction={handleJumpToPinned}
                        onUnpinAction={handleUnpin}
                        onOpenAttachmentsAction={() =>
                            setAttachmentsOpen((value) => !value)
                        }
                        attachmentsOpen={attachmentsOpen}
                    />
                </div>

                {attachmentsOpen && (
                    <ChatAttachmentsPanel
                        messages={messages}
                        onCloseAction={() => setAttachmentsOpen(false)}
                        onPreviewFileAction={openPreview}
                        onJumpToMessageAction={jumpToMessage}
                    />
                )}
            </div>

            {forwarding && (
                <ForwardDialog
                    chats={chatList}
                    currentUserUuid={currentUserUuid}
                    onCloseAction={() => setForwarding(null)}
                    onForwardAction={handleForward}
                />
            )}

            {previewIndex >= 0 && previewFiles[previewIndex] && (
                <MediaPreviewModal
                    file={previewFiles[previewIndex]}
                    siblings={previewFiles}
                    currentIndex={previewIndex}
                    onCloseAction={closePreview}
                    onNavigateAction={navigatePreview}
                />
            )}
        </>
    );
}

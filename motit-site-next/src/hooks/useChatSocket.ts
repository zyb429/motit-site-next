"use client";

import { useEffect, useRef } from "react";
import type { Socket } from "socket.io-client";
import { getSocket } from "@/lib/socket-client";

// ------------------------------------------------------
// Types
// ------------------------------------------------------

export type NewMessageHandler = (msg: {
    uuid: string;
    chat_uuid: string;
    content: string;
    kind: string;
    created_at: string;
    reply_to_uuid?: string | null;
    forwarded_from_message_uuid?: string | null;
    forwarded_from_chat_uuid?: string | null;
    forwarded_from_user_uuid?: string | null;
    attachments?: Array<{
        uuid: string;
        file: {
            id: number;
            uuid: string;
            name: string;
            url: string;
            mime: string | null;
            size: number | null;
        };
    }>;
    user: {
        uuid: string;
        full_name: string | null;
        username: string | null;
        avatar_url: string | null;
    } | null;
}) => void;

export type TypingHandler = (payload: {
    chatUuid: string;
    userUuid: string;
    typing: boolean;
}) => void;

export type PresenceHandler = (payload: {
    userUuid: string;
    status: "online" | "offline";
}) => void;

export type MessageReadHandler = (payload: {
    chatUuid: string;
    userUuid: string;
    readAt: string;
}) => void;

export type MessageDeletedHandler = (payload: {
    messageUuid: string;
    deletedBy?: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    };
}) => void;

export type ChatRemovedHandler = (payload: {
    event: "chat:removed";
    chatUuid: string;
}) => void;

export type ChatUpdatedHandler = (payload: {
    event: "chat:updated";
    chatUuid: string;
    patch: Partial<{
        is_muted: boolean;
        is_pinned: boolean;
    }>;
}) => void;

export type ChatCreatedHandler = (payload: {
    event: "chat:created";
    chatUuid: string;
}) => void;

export type MessageEditedPayload = {
    event: "message:edited";
    message: {
        uuid: string;
        chat_uuid: string;
        content: string;
        edited_at: string;
        [key: string]: unknown;
    };
};

export type MessageEditedHandler = (payload: MessageEditedPayload) => void;

export type MessagePinnedPayload = {
    event: "message:pinned";
    scope: "everyone";
    chatUuid: string;
    messageUuid: string;
    pinnedByUuid: string;
    pinnedAt: string;
    message: {
        uuid: string;
        chat_uuid: string;
        content: string;
        kind: string;
        created_at: string;
        [key: string]: unknown;
    };
};

export type MessageUnpinnedPayload = {
    event: "message:unpinned";
    scope: "everyone";
    chatUuid: string;
    messageUuid: string;
    unpinnedByUuid: string;
};

export type MessagePinnedHandler = (payload: MessagePinnedPayload) => void;

export type MessageUnpinnedHandler = (payload: MessageUnpinnedPayload) => void;

// ------------------------------------------------------
// Shared room reference counting
// ------------------------------------------------------

const roomReferences = new WeakMap<Socket, Map<string, number>>();
const joinedRooms = new WeakMap<Socket, Set<string>>();
const pendingRooms = new WeakMap<Socket, Set<string>>();

function getRoomReferences(socket: Socket) {
    let references = roomReferences.get(socket);

    if (!references) {
        references = new Map<string, number>();
        roomReferences.set(socket, references);
    }

    return references;
}

function getJoinedRooms(socket: Socket) {
    let rooms = joinedRooms.get(socket);

    if (!rooms) {
        rooms = new Set<string>();
        joinedRooms.set(socket, rooms);
    }

    return rooms;
}

function getPendingRooms(socket: Socket) {
    let rooms = pendingRooms.get(socket);

    if (!rooms) {
        rooms = new Set<string>();
        pendingRooms.set(socket, rooms);
    }

    return rooms;
}

/**
 * Вступаем в комнату только после подтверждения сервера.
 * Это исключает ложное состояние, когда клиент считает,
 * что комната подключена, хотя сервер отказал в доступе.
 */
function joinRoom(socket: Socket, chatUuid: string) {
    if (!socket.connected) return;

    const references = getRoomReferences(socket);
    const joined = getJoinedRooms(socket);
    const pending = getPendingRooms(socket);

    if (
        (references.get(chatUuid) ?? 0) <= 0 ||
        joined.has(chatUuid) ||
        pending.has(chatUuid)
    ) {
        return;
    }

    pending.add(chatUuid);

    socket.emit("chat:join", chatUuid, (result?: { ok?: boolean }) => {
        pending.delete(chatUuid);

        // Компонент мог размонтироваться, пока сервер
        // проверял доступ и обрабатывал вступление.
        if ((references.get(chatUuid) ?? 0) <= 0) {
            if (result?.ok && socket.connected) {
                socket.emit("chat:leave", chatUuid);
            }

            return;
        }

        if (!socket.connected) return;

        if (result?.ok) {
            joined.add(chatUuid);
        } else {
            joined.delete(chatUuid);
            console.warn("[socket] unable to join chat:", chatUuid);
        }
    });
}

function retainRoom(socket: Socket, chatUuid: string) {
    const references = getRoomReferences(socket);
    const count = references.get(chatUuid) ?? 0;

    references.set(chatUuid, count + 1);

    if (count === 0) {
        joinRoom(socket, chatUuid);
    }
}

function releaseRoom(socket: Socket, chatUuid: string) {
    const references = getRoomReferences(socket);
    const count = references.get(chatUuid) ?? 0;

    if (count <= 1) {
        references.delete(chatUuid);

        getJoinedRooms(socket).delete(chatUuid);
        getPendingRooms(socket).delete(chatUuid);

        if (socket.connected) {
            socket.emit("chat:leave", chatUuid);
        }

        return;
    }

    references.set(chatUuid, count - 1);
}

function rejoinRooms(socket: Socket) {
    getJoinedRooms(socket).clear();
    getPendingRooms(socket).clear();

    const references = getRoomReferences(socket);

    for (const [chatUuid, count] of references) {
        if (count > 0) {
            joinRoom(socket, chatUuid);
        }
    }
}

function clearJoinedRooms(socket: Socket) {
    getJoinedRooms(socket).clear();
    getPendingRooms(socket).clear();
}

// ------------------------------------------------------
// Hook
// ------------------------------------------------------

export function useChatSocket({
    userUuid,
    chatUuids,
    onMessageAction,
    onTypingAction,
    onPresenceAction,
    onReadAction,
    onDeletedAction,
    onChatRemovedAction,
    onChatUpdatedAction,
    onEditedAction,
    onChatCreatedAction,
    onPinnedAction,
    onUnpinnedAction,
}: {
    userUuid: string;
    chatUuids: string[];
    onMessageAction?: NewMessageHandler;
    onTypingAction?: TypingHandler;
    onPresenceAction?: PresenceHandler;
    onReadAction?: MessageReadHandler;
    onDeletedAction?: MessageDeletedHandler;
    onChatRemovedAction?: ChatRemovedHandler;
    onChatUpdatedAction?: ChatUpdatedHandler;
    onEditedAction?: MessageEditedHandler;
    onChatCreatedAction?: ChatCreatedHandler;
    onPinnedAction?: MessagePinnedHandler;
    onUnpinnedAction?: MessageUnpinnedHandler;
}) {
    const handlersRef = useRef({
        onMessageAction,
        onTypingAction,
        onPresenceAction,
        onReadAction,
        onDeletedAction,
        onChatRemovedAction,
        onChatUpdatedAction,
        onEditedAction,
        onChatCreatedAction,
        onPinnedAction,
        onUnpinnedAction,
    });

    useEffect(() => {
        handlersRef.current = {
            onMessageAction,
            onTypingAction,
            onPresenceAction,
            onReadAction,
            onDeletedAction,
            onChatRemovedAction,
            onChatUpdatedAction,
            onEditedAction,
            onChatCreatedAction,
            onPinnedAction,
            onUnpinnedAction,
        };
    }, [
        onMessageAction,
        onTypingAction,
        onPresenceAction,
        onReadAction,
        onDeletedAction,
        onChatRemovedAction,
        onChatUpdatedAction,
        onEditedAction,
        onChatCreatedAction,
        onPinnedAction,
        onUnpinnedAction,
    ]);

    const normalizedChatUuids = [...new Set(chatUuids.filter(Boolean))].sort();

    const chatUuidsKey = normalizedChatUuids.join("|");

    useEffect(() => {
        if (!userUuid) return;

        const socket = getSocket(userUuid);
        const rooms = chatUuidsKey ? chatUuidsKey.split("|") : [];

        const handleMessage: NewMessageHandler = (msg) => {
            handlersRef.current.onMessageAction?.(msg);
        };

        const handleTyping: TypingHandler = (payload) => {
            handlersRef.current.onTypingAction?.(payload);
        };

        const handlePresence: PresenceHandler = (payload) => {
            handlersRef.current.onPresenceAction?.(payload);
        };

        const handleRead: MessageReadHandler = (payload) => {
            handlersRef.current.onReadAction?.(payload);
        };

        const handleDeleted: MessageDeletedHandler = (payload) => {
            handlersRef.current.onDeletedAction?.(payload);
        };

        const handleChatRemoved: ChatRemovedHandler = (payload) => {
            handlersRef.current.onChatRemovedAction?.(payload);
        };

        const handleChatUpdated: ChatUpdatedHandler = (payload) => {
            handlersRef.current.onChatUpdatedAction?.(payload);
        };

        const handleEdited: MessageEditedHandler = (payload) => {
            handlersRef.current.onEditedAction?.(payload);
        };

        const handleChatCreated: ChatCreatedHandler = (payload) => {
            handlersRef.current.onChatCreatedAction?.(payload);
        };

        const handlePinned: MessagePinnedHandler = (payload) => {
            handlersRef.current.onPinnedAction?.(payload);
        };

        const handleUnpinned: MessageUnpinnedHandler = (payload) => {
            handlersRef.current.onUnpinnedAction?.(payload);
        };

        const handleConnect = () => {
            console.log("[socket] connected, restoring chat rooms");
            rejoinRooms(socket);
        };

        const handleDisconnect = () => {
            clearJoinedRooms(socket);
        };

        socket.on("message:new", handleMessage);
        socket.on("typing", handleTyping);
        socket.on("presence:update", handlePresence);
        socket.on("message:read", handleRead);
        socket.on("message:deleted", handleDeleted);
        socket.on("chat:removed", handleChatRemoved);
        socket.on("chat:updated", handleChatUpdated);
        socket.on("message:edited", handleEdited);
        socket.on("chat:created", handleChatCreated);
        socket.on("message:pinned", handlePinned);
        socket.on("message:unpinned", handleUnpinned);

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);

        for (const chatUuid of rooms) {
            retainRoom(socket, chatUuid);
        }

        if (socket.connected) {
            rejoinRooms(socket);
        } else {
            socket.connect();
        }

        return () => {
            socket.off("connect", handleConnect);
            socket.off("disconnect", handleDisconnect);

            for (const chatUuid of rooms) {
                releaseRoom(socket, chatUuid);
            }

            socket.off("message:new", handleMessage);
            socket.off("typing", handleTyping);
            socket.off("presence:update", handlePresence);
            socket.off("message:read", handleRead);
            socket.off("message:deleted", handleDeleted);
            socket.off("chat:removed", handleChatRemoved);
            socket.off("chat:updated", handleChatUpdated);
            socket.off("message:edited", handleEdited);
            socket.off("chat:created", handleChatCreated);
            socket.off("message:pinned", handlePinned);
            socket.off("message:unpinned", handleUnpinned);
        };
    }, [userUuid, chatUuidsKey]);
}

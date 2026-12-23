
"use client";

import { useState, useSyncExternalStore, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { Check, CheckCheck, CornerUpLeft, Forward, Pin } from "lucide-react";
import type { ChatMessageItem } from "@/lib/db/chat";
import type { PreviewFile } from "./MediaPreviewModal";
import { MessageContextMenu } from "./MessageContextMenu";
import { MessageAttachments } from "./MessageAttachments";
import { ClientOnly } from "@/components/ClientOnly";
import { formatMessageTime } from "@/lib/format-time";
import { Linkify } from "./Linkify";
import { LinkPreview } from "./LinkPreview";

type PinScope = "self" | "everyone";

export function MessageBubble({
    message,
    currentUserUuid,
    replyToMessage,
    isPinned,
    pinnedScopes = [],
    onReplyAction,
    onCopyAction,
    onEditAction,
    onDeleteAction,
    onReactAction,
    onForwardAction,
    onPinAction,
    onUnpinAction,
    onJumpToReplyAction,
    onPreviewFileAction,
}: {
    message: ChatMessageItem;
    currentUserUuid: string;
    replyToMessage?: ChatMessageItem | null;
    isPinned?: boolean;
    pinnedScopes?: PinScope[];
    onReplyAction?: (message: ChatMessageItem) => void;
    onCopyAction?: (message: ChatMessageItem) => void;
    onEditAction?: (message: ChatMessageItem) => void;
    onDeleteAction?: (
        message: ChatMessageItem,
        scope: PinScope,
    ) => void;
    onReactAction?: (message: ChatMessageItem, emoji: string) => void;
    onForwardAction?: (message: ChatMessageItem) => void;
    onPinAction?: (message: ChatMessageItem, scope: PinScope) => void;
    onUnpinAction?: (message: ChatMessageItem, scope: PinScope) => void;
    onJumpToReplyAction?: (messageUuid: string) => void;
    onPreviewFileAction?: (file: PreviewFile, allFiles: PreviewFile[]) => void;
}) {
    const isOwn = message.user?.uuid === currentUserUuid;
    const isSystem =
        message.kind === "system" || message.kind === "status_change";

    const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
    const mounted = useSyncExternalStore(
        () => () => {},
        () => true,
        () => false,
    );

    if (isSystem) {
        return (
            <div className="text-center py-1">
                <span className="text-xs text-(--text-muted) italic px-2 py-0.5 rounded-full bg-(--bg-primary)">
                    {message.content}
                </span>
            </div>
        );
    }

    if (message.deleted_at) {
        const deleter = message.deleted_by;
        const isMe = deleter?.uuid === currentUserUuid;
        const name = deleter?.full_name ?? deleter?.username;

        return (
            <div className="text-center py-1">
                <span className="text-xs text-(--text-muted) italic px-2 py-0.5 rounded-full bg-(--bg-primary)">
                    {isMe || !name
                        ? "Сообщение удалено"
                        : `${name} удалил(а) сообщение`}
                </span>
            </div>
        );
    }

    const isRead =
        isOwn &&
        message.read_receipts.some((r) => r.user_uuid !== currentUserUuid);

    function handleContextMenu(e: MouseEvent<HTMLDivElement>) {
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
    }

    const reactionGroups = message.reactions.reduce<
        Record<string, { count: number; mine: boolean }>
    >((acc, r) => {
        if (!acc[r.emoji]) acc[r.emoji] = { count: 0, mine: false };
        acc[r.emoji].count += 1;
        if (r.user_uuid === currentUserUuid) acc[r.emoji].mine = true;
        return acc;
    }, {});

    const hasAttachments = message.attachments.length > 0;

    return (
        <div className="relative">
            <div
                className={`flex gap-2 ${isOwn ? "flex-row-reverse" : "flex-row"}`}
                onContextMenu={handleContextMenu}
            >
                {!isOwn && (
                    <div className="w-8 h-8 rounded-full bg-(--bg-primary) border border-(--border) flex items-center justify-center shrink-0 overflow-hidden">
                        {message.user?.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={message.user.avatar_url}
                                alt={message.user.full_name ?? ""}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="text-xs font-medium text-(--text-muted)">
                                {(
                                    message.user?.full_name ??
                                    message.user?.username ??
                                    "?"
                                )
                                    .slice(0, 1)
                                    .toUpperCase()}
                            </span>
                        )}
                    </div>
                )}

                <div
                    className={`max-w-[70%] ${
                        isOwn ? "items-end" : "items-start"
                    } flex flex-col`}
                >
                    {!isOwn && message.user && (
                        <div className="text-xs text-(--text-muted) mb-0.5 px-1">
                            {message.user.full_name ??
                                message.user.username ??
                                "—"}
                        </div>
                    )}

                    <div
                        className={`text-sm ${
                            isOwn
                                ? "bg-(--accent) text-(--bg-card) rounded-2xl rounded-br-sm"
                                : "bg-(--bg-primary) text-(--text-primary) rounded-2xl rounded-bl-sm"
                        } ${hasAttachments && !message.content ? "p-1" : "px-3 py-2"}`}
                    >
                        {message.forwarded_from_message_uuid && (
                            <div
                                className={`flex items-center gap-1 text-[10px] mb-1 italic px-2 ${
                                    isOwn
                                        ? "text-white/70"
                                        : "text-(--text-muted)"
                                }`}
                            >
                                <Forward size={10} />
                                Переслано
                            </div>
                        )}

                        {message.reply_to_uuid && replyToMessage && (
                            <button
                                type="button"
                                onClick={() =>
                                    onJumpToReplyAction?.(
                                        message.reply_to_uuid!,
                                    )
                                }
                                className={`block w-full text-left mb-1.5 px-2 py-1 rounded-lg border-l-2 ${
                                    isOwn
                                        ? "bg-black/10 border-white/40 text-white/80"
                                        : "bg-(--bg-card) border-(--accent) text-(--text-muted)"
                                }`}
                            >
                                <div className="flex items-center gap-1 text-[10px] mb-0.5">
                                    <CornerUpLeft size={10} />
                                    <span>
                                        {replyToMessage.user?.full_name ??
                                            replyToMessage.user?.username ??
                                            "Сообщение"}
                                    </span>
                                </div>
                                <div className="text-xs truncate">
                                    {replyToMessage.content.slice(0, 100)}
                                </div>
                            </button>
                        )}

                        {message.content && (
                            <div
                                className={`whitespace-pre-wrap wrapbreak-word ${
                                    hasAttachments ? "px-2 pt-1.5" : ""
                                }`}
                            >
                                <Linkify text={message.content} />
                                {message.edited_at && (
                                    <span className="ml-1 text-[10px] opacity-60">
                                        (изм.)
                                    </span>
                                )}
                            </div>
                        )}

                        {message.content && (
                            <LinkPreview text={message.content} />
                        )}

                        {hasAttachments && (
                            <MessageAttachments
                                attachments={message.attachments}
                                onPreviewFileAction={onPreviewFileAction}
                            />
                        )}
                    </div>

                    {Object.keys(reactionGroups).length > 0 && (
                        <div
                            className={`flex flex-wrap gap-1 mt-1 ${
                                isOwn ? "justify-end" : "justify-start"
                            }`}
                        >
                            {Object.entries(reactionGroups).map(
                                ([emoji, { count, mine }]) => (
                                    <button
                                        key={emoji}
                                        type="button"
                                        onClick={() =>
                                            onReactAction?.(message, emoji)
                                        }
                                        className={`text-xs px-1.5 py-0.5 rounded-full border transition-colors ${
                                            mine
                                                ? "bg-(--accent-dim) border-(--accent)"
                                                : "bg-(--bg-primary) border-(--border) hover:border-(--accent)"
                                        }`}
                                    >
                                        {emoji} {count}
                                    </button>
                                ),
                            )}
                        </div>
                    )}

                    <div
                        className={`flex items-center gap-1 mt-0.5 px-1 text-[10px] text-(--text-muted) ${
                            isOwn ? "flex-row-reverse" : ""
                        }`}
                    >
                        {isPinned && (
                            <span
                                title="Закреплено"
                                className="text-(--accent)"
                            >
                                <Pin size={12} />
                            </span>
                        )}
                        <span>
                            <ClientOnly>
                                {formatMessageTime(message.created_at)}
                            </ClientOnly>
                        </span>
                        {isOwn && (
                            <span title={isRead ? "Прочитано" : "Отправлено"}>
                                {isRead ? (
                                    <CheckCheck
                                        size={12}
                                        className="text-(--accent)"
                                    />
                                ) : (
                                    <Check size={12} />
                                )}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {menu &&
                mounted &&
                createPortal(
                    <MessageContextMenu
                        x={menu.x}
                        y={menu.y}
                        isOwn={isOwn}
                        pinnedScopes={pinnedScopes}
                        onCloseAction={() => setMenu(null)}
                        onReplyAction={() => onReplyAction?.(message)}
                        onCopyAction={() => onCopyAction?.(message)}
                        onEditAction={() => onEditAction?.(message)}
                        onDeleteAction={
                            onDeleteAction
                                ? (scope) => onDeleteAction(message, scope)
                                : undefined
                        }
                        onForwardAction={() => onForwardAction?.(message)}
                        onPinAction={
                            onPinAction
                                ? (scope) => onPinAction(message, scope)
                                : undefined
                        }
                        onUnpinAction={
                            onUnpinAction
                                ? (scope) => onUnpinAction(message, scope)
                                : undefined
                        }
                        onReactAction={(emoji) => {
                            if (emoji !== "more") {
                                onReactAction?.(message, emoji);
                            }
                        }}
                    />,
                    document.body,
                )}
        </div>
    );
}

// src/components/chat/ChatListItem.tsx
"use client";

import Link from "next/link";
import {
    Users,
    Hash,
    Lock,
    Pin,
    BellOff,
    Paperclip,
    Forward,
} from "lucide-react";

import type { ChatListItem as ChatListItemType } from "@/lib/db/chat";
import { ClientOnly } from "@/components/ClientOnly";
import { formatChatListTime } from "@/lib/format-time";

export function ChatListItem({
    chat,
    currentUserUuid,
    href,
    isActive,
    typingUsers,
    isOnlineAction,
    onContextMenuAction,
    onChatClickAction,
}: {
    chat: ChatListItemType;
    currentUserUuid: string;
    href: string;
    isActive: boolean;
    onContextMenuAction?: (
        chat: ChatListItemType,
        x: number,
        y: number,
    ) => void;
    onChatClickAction?: (chat: ChatListItemType) => void;
    typingUsers: string[];
    isOnlineAction: (userUuid: string) => boolean;
}) {
    const otherMember = chat.members.find(
        (m) => m.user.uuid !== currentUserUuid,
    );

    const isDirectOnline =
        chat.kind === "direct" && otherMember
            ? isOnlineAction(otherMember.user.uuid)
            : false;

    const isTyping = typingUsers.length > 0;

    const displayName =
        chat.kind === "direct"
            ? (otherMember?.user.full_name ??
              otherMember?.user.username ??
              "Без имени")
            : (chat.name ?? "Без названия");

    const KindIcon =
        chat.kind === "private_channel"
            ? Lock
            : chat.kind === "channel"
              ? Hash
              : chat.kind === "group"
                ? Users
                : null;

    const lastMessage = chat.last_message;

    const isSystemMessage =
        lastMessage?.kind === "system" || lastMessage?.kind === "status_change";

    const lastMessageAuthor = lastMessage?.user;
    const isMyMessage = lastMessageAuthor?.uuid === currentUserUuid;

    const isGroupLike =
        chat.kind === "group" ||
        chat.kind === "channel" ||
        chat.kind === "private_channel" ||
        chat.kind === "ticket";

    let authorName: string | null = null;

    if (chat.kind === "saved" || !lastMessageAuthor) {
        authorName = null;
    } else if (isMyMessage) {
        authorName = "Вы:";
    } else if (isGroupLike) {
        const name = lastMessageAuthor.full_name ?? lastMessageAuthor.username;

        authorName = name ? `${name}:` : null;
    }

    // Вложения последнего сообщения
    const attachments = lastMessage?.attachments ?? [];
    const attachmentCount = attachments.length;

    const attachmentPreview =
        attachmentCount === 1
            ? attachments[0].file.name
            : attachmentCount > 1
              ? `${attachmentCount} файла`
              : null;

    const messageContent = lastMessage?.content?.trim();

    const hasForwardedMessage = Boolean(
        lastMessage?.forwarded_from_message_uuid,
    );

    const hasMessagePreview = Boolean(messageContent) || attachmentCount > 0;

    return (
        <Link
            href={href}
            onClick={() => onChatClickAction?.(chat)}
            onContextMenu={(e) => {
                e.preventDefault();
                onContextMenuAction?.(chat, e.clientX, e.clientY);
            }}
            className={`flex items-start gap-3 p-3 rounded-lg transition-colors ${
                isActive
                    ? "bg-(--accent-dim) border border-(--accent)"
                    : "hover:bg-(--bg-primary) border border-transparent"
            }`}
        >
            {/* Аватар */}
            <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full bg-(--bg-primary) border border-(--border) flex items-center justify-center overflow-hidden">
                    {chat.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={chat.avatar_url}
                            alt={displayName}
                            className="w-full h-full object-cover"
                        />
                    ) : chat.kind === "direct" &&
                      otherMember?.user.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={otherMember.user.avatar_url}
                            alt={displayName}
                            className="w-full h-full object-cover"
                        />
                    ) : KindIcon ? (
                        <KindIcon size={16} className="text-(--text-muted)" />
                    ) : (
                        <span className="text-sm font-medium text-(--text-muted)">
                            {displayName.slice(0, 1).toUpperCase()}
                        </span>
                    )}
                </div>

                {isDirectOnline && (
                    <span
                        className="absolute bottom-0 right-0 z-10 w-3 h-3 rounded-full bg-green-500 border-2 border-(--bg-card)"
                        aria-label="В сети"
                        title="В сети"
                    />
                )}
            </div>

            {/* Контент */}
            <div className="min-w-0 flex-1">
                {/* Заголовок */}
                <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-medium text-(--text-primary) truncate">
                        {displayName}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        {chat.is_muted && (
                            <BellOff
                                size={12}
                                className="text-(--text-muted)"
                            />
                        )}

                        {chat.is_pinned && (
                            <Pin size={12} className="text-(--text-muted)" />
                        )}

                        {lastMessage && (
                            <div className="text-[10px] text-(--text-muted)">
                                <ClientOnly>
                                    {formatChatListTime(lastMessage.created_at)}
                                </ClientOnly>
                            </div>
                        )}
                    </div>
                </div>

                {/* Превью последнего сообщения */}
                {isTyping ? (
                    <div className="mt-0.5 min-w-0">
                        <span className="text-xs font-medium text-(--accent) animate-pulse">
                            {typingUsers.length > 1
                                ? `${typingUsers.length} печатают…`
                                : "Печатает…"}
                        </span>
                    </div>
                ) : lastMessage ? (
                    <div className="flex items-center gap-1 mt-0.5 min-w-0">
                        {/* Автор */}
                        {authorName && (
                            <span
                                className={`text-xs shrink-0 font-medium ${
                                    isSystemMessage
                                        ? "text-(--text-muted) opacity-70"
                                        : "text-(--text-muted)"
                                }`}
                            >
                                {authorName}
                            </span>
                        )}

                        {/* Превью */}
                        <div className="flex items-center gap-1 min-w-0 flex-1">
                            {hasForwardedMessage && (
                                <Forward
                                    size={12}
                                    className="shrink-0 text-(--text-muted)"
                                />
                            )}

                            {hasForwardedMessage && (
                                <span className="text-xs text-(--text-muted) shrink-0">
                                    Переслано
                                </span>
                            )}

                            {messageContent && (
                                <span
                                    className={`text-xs truncate ${
                                        isSystemMessage
                                            ? "text-(--text-muted) italic"
                                            : "text-(--text-muted)"
                                    }`}
                                >
                                    {messageContent}
                                </span>
                            )}

                            {attachmentCount > 0 && (
                                <span className="flex items-center gap-1 min-w-0 text-xs text-(--text-muted)">
                                    <Paperclip size={12} className="shrink-0" />
                                    <span className="truncate">
                                        {attachmentPreview}
                                    </span>
                                </span>
                            )}

                            {!hasMessagePreview && !hasForwardedMessage && (
                                <span className="text-xs text-(--text-muted)">
                                    Сообщение
                                </span>
                            )}
                        </div>
                    </div>
                ) : null}
            </div>

            {/* Badge непрочитанных */}
            {chat.unread_count > 0 &&
                (chat.is_muted ? (
                    <div
                        className="shrink-0 w-2.5 h-2.5 rounded-full bg-(--accent)"
                        aria-label="Непрочитанные"
                    />
                ) : (
                    <div className="shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-(--accent) text-(--bg-card) text-[10px] font-semibold flex items-center justify-center">
                        {chat.unread_count > 99 ? "99+" : chat.unread_count}
                    </div>
                ))}
        </Link>
    );
}

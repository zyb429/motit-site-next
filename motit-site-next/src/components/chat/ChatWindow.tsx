
"use client";

import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { MessageInput } from "./MessageInput";
import { TypingIndicator } from "./TypingIndicator";
import type { ChatMessageItem, PinnedMessageItem } from "@/lib/db/chat";
import type { PreviewFile } from "./MediaPreviewModal";
import { PinnedBanner } from "./PinnedBanner";

type PinScope = "self" | "everyone";

type ChatWindowProps = {
    chat: {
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
    currentUserUuid: string;
    isAdmin?: boolean;
    messages: ChatMessageItem[];
    onSendMessageAction: (content: string) => Promise<void>;
    onTypingAction?: () => void;
    onLoadMoreAction?: () => void;
    hasMore?: boolean;
    isOnlineAction?: (userUuid: string) => boolean;
    typingUsers?: string[];
    onPreviewFileAction?: (file: PreviewFile, allFiles: PreviewFile[]) => void;
    onOpenPinnedAction?: () => void;
    replyTo?: ChatMessageItem | null;
    onReplyAction?: (message: ChatMessageItem) => void;
    onCancelReplyAction?: () => void;
    editing?: ChatMessageItem | null;
    onEditAction?: (message: ChatMessageItem) => void;
    onCancelEditAction?: () => void;
    onEditSubmitAction?: (
        messageUuid: string,
        content: string,
    ) => Promise<void>;
    onDeleteAction?: (
        message: ChatMessageItem,
        scope: PinScope,
    ) => void;
    onCopyAction?: (message: ChatMessageItem) => void;
    onReactAction?: (message: ChatMessageItem, emoji: string) => void;
    onForwardAction?: (message: ChatMessageItem) => void;
    onPinAction?: (message: ChatMessageItem, scope: PinScope) => void;
    onAttachAction?: (files: File[], content: string) => Promise<void>;
    inputDisabled?: boolean;
    pinned?: PinnedMessageItem[];
    pinnedUuids?: Set<string>;
    onJumpToPinnedAction?: (messageUuid: string) => void;
    onUnpinAction?: (messageUuid: string, scope: PinScope) => void;

    onChatInfoAction?: () => void;
    onChatSettingsAction?: () => void;
    onChatAddMembersAction?: () => void;
    onChatToggleMuteAction?: () => void;
    onChatLeaveAction?: () => void;
    onChatDeleteAction?: () => void;

    onOpenAttachmentsAction?: () => void;
    attachmentsOpen?: boolean;
};

export function ChatWindow({
    chat,
    currentUserUuid,
    isAdmin = false,
    messages,
    onSendMessageAction,
    onTypingAction,
    onLoadMoreAction,
    hasMore,
    isOnlineAction,
    typingUsers = [],
    replyTo,
    onReplyAction,
    onCancelReplyAction,
    editing,
    onEditAction,
    onCancelEditAction,
    onEditSubmitAction,
    onDeleteAction,
    onCopyAction,
    onReactAction,
    onForwardAction,
    onPinAction,
    onAttachAction,
    inputDisabled,
    onPreviewFileAction,
    pinned,
    pinnedUuids,
    onJumpToPinnedAction,
    onUnpinAction,
    onOpenPinnedAction,
    onChatInfoAction,
    onChatSettingsAction,
    onChatAddMembersAction,
    onChatToggleMuteAction,
    onChatLeaveAction,
    onChatDeleteAction,
    onOpenAttachmentsAction,
    attachmentsOpen = false,
}: ChatWindowProps) {
    const typingNames = typingUsers
        .filter((uuid) => uuid !== currentUserUuid)
        .map((uuid) => {
            const member = chat.members.find((item) => item.user.uuid === uuid);

            return member?.user.full_name ?? member?.user.username ?? "Кто-то";
        });

    return (
        <div className="flex flex-col h-full min-h-0 overflow-hidden">
            <ChatHeader
                chat={chat}
                currentUserUuid={currentUserUuid}
                isAdmin={isAdmin}
                isOnlineAction={isOnlineAction}
                onInfoAction={onChatInfoAction}
                onSettingsAction={onChatSettingsAction}
                onAddMembersAction={onChatAddMembersAction}
                onToggleMuteAction={onChatToggleMuteAction}
                onLeaveAction={onChatLeaveAction}
                onDeleteAction={onChatDeleteAction}
                onOpenAttachmentsAction={onOpenAttachmentsAction}
                attachmentsOpen={attachmentsOpen}
            />

            {pinned &&
                pinned.length > 0 &&
                onJumpToPinnedAction &&
                onOpenPinnedAction && (
                    <PinnedBanner
                        pinned={pinned}
                        onJumpAction={onJumpToPinnedAction}
                        onOpenListAction={onOpenPinnedAction}
                    />
                )}

            <MessageList
                messages={messages}
                currentUserUuid={currentUserUuid}
                onLoadMoreAction={onLoadMoreAction}
                hasMore={hasMore}
                pinned={pinned}
                pinnedUuids={pinnedUuids}
                onUnpinAction={onUnpinAction}
                onReplyAction={onReplyAction}
                onCopyAction={onCopyAction}
                onEditAction={onEditAction}
                onDeleteAction={onDeleteAction}
                onReactAction={onReactAction}
                onForwardAction={onForwardAction}
                onPinAction={onPinAction}
                onPreviewFileAction={onPreviewFileAction}
            />

            <TypingIndicator names={typingNames} />

            <MessageInput
                key={editing?.uuid ?? "new"}
                onSendMessageAction={onSendMessageAction}
                onAttachAction={onAttachAction}
                onTypingAction={onTypingAction}
                replyTo={replyTo}
                onCancelReplyAction={onCancelReplyAction}
                editing={editing}
                onCancelEditAction={onCancelEditAction}
                onEditSubmitAction={onEditSubmitAction}
                disabled={inputDisabled}
            />
        </div>
    );
}

"use client";

import { useEffect, useMemo, useRef, useCallback, useState } from "react";
import type { ChatMessageItem, PinnedMessageItem } from "@/lib/db/chat";
import type { PreviewFile } from "./MediaPreviewModal";
import { MessageBubble } from "./MessageBubble";
import { dayKey } from "@/lib/format-time";
import { DateDivider } from "./DateDivider";

type PinScope = "self" | "everyone";

export function MessageList({
    messages,
    currentUserUuid,
    onLoadMoreAction,
    hasMore,
    pinned,
    pinnedUuids,
    onUnpinAction,
    onReplyAction,
    onCopyAction,
    onEditAction,
    onDeleteAction,
    onReactAction,
    onForwardAction,
    onPinAction,
    onPreviewFileAction,
}: {
    messages: ChatMessageItem[];
    currentUserUuid: string;
    onLoadMoreAction?: () => void;
    hasMore?: boolean;
    pinned?: PinnedMessageItem[];
    pinnedUuids?: Set<string>;
    onUnpinAction?: (messageUuid: string, scope: PinScope) => void;
    onReplyAction?: (message: ChatMessageItem) => void;
    onCopyAction?: (message: ChatMessageItem) => void;
    onEditAction?: (message: ChatMessageItem) => void;
    onDeleteAction?: (message: ChatMessageItem, scope: PinScope) => void;
    onReactAction?: (message: ChatMessageItem, emoji: string) => void;
    onForwardAction?: (message: ChatMessageItem) => void;
    onPinAction?: (message: ChatMessageItem, scope: PinScope) => void;
    onPreviewFileAction?: (file: PreviewFile, allFiles: PreviewFile[]) => void;
}) {
    const bottomRef = useRef<HTMLDivElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const prevScrollHeightRef = useRef<number>(0);

    const [showScrollToBottom, setShowScrollToBottom] = useState(false);

    const uniqueMessages = useMemo(() => {
        const seen = new Set<string>();

        return messages.filter((m) => {
            if (!m.uuid) return false;
            if (seen.has(m.uuid)) return false;

            seen.add(m.uuid);
            return true;
        });
    }, [messages]);

    const messagesByUuid = useMemo(
        () => new Map(uniqueMessages.map((m) => [m.uuid, m])),
        [uniqueMessages],
    );

    const pinnedScopesByMessageUuid = useMemo(() => {
        const result = new Map<string, PinScope[]>();

        for (const pin of pinned ?? []) {
            const messageUuid = pin.message.uuid;
            const scopes = result.get(messageUuid) ?? [];

            if (!scopes.includes(pin.scope)) {
                scopes.push(pin.scope);
            }

            result.set(messageUuid, scopes);
        }

        return result;
    }, [pinned]);

    type RenderItem =
        | { kind: "divider"; key: string; date: Date }
        | { kind: "message"; key: string; message: ChatMessageItem };

    const renderItems = useMemo<RenderItem[]>(() => {
        const items: RenderItem[] = [];
        let lastDay: string | null = null;

        for (const m of uniqueMessages) {
            if (!m.created_at) continue;

            const d =
                typeof m.created_at === "string"
                    ? new Date(m.created_at)
                    : m.created_at;

            const key = dayKey(d);

            if (key !== lastDay) {
                items.push({
                    kind: "divider",
                    key: `divider-${key}`,
                    date: d,
                });

                lastDay = key;
            }

            items.push({
                kind: "message",
                key: m.uuid,
                message: m,
            });
        }

        return items;
    }, [uniqueMessages]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const distanceToBottom =
            container.scrollHeight -
            container.scrollTop -
            container.clientHeight;

        const isNearBottom = distanceToBottom < 150;

        setShowScrollToBottom(!isNearBottom);

        if (isNearBottom) {
            bottomRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "end",
            });
        }
    }, [uniqueMessages.length]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        if (prevScrollHeightRef.current > 0 && uniqueMessages.length > 0) {
            const diff = container.scrollHeight - prevScrollHeightRef.current;

            if (diff > 0) {
                container.scrollTop += diff;
            }
        }

        prevScrollHeightRef.current = container.scrollHeight;
    }, [uniqueMessages.length]);

    const handleScroll = useCallback(() => {
        const container = containerRef.current;
        if (!container) return;

        const distanceToBottom =
            container.scrollHeight -
            container.scrollTop -
            container.clientHeight;

        setShowScrollToBottom(distanceToBottom > 240);

        if (onLoadMoreAction && hasMore && container.scrollTop < 100) {
            onLoadMoreAction();
        }
    }, [onLoadMoreAction, hasMore]);

    const scrollToBottom = useCallback(() => {
        bottomRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end",
        });
    }, []);

    function jumpToMessage(messageUuid: string) {
        const el = document.querySelector(
            `[data-message-uuid="${messageUuid}"]`,
        );

        if (el) {
            el.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });

            el.classList.add("ring-2", "ring-(--accent)", "rounded-2xl");

            setTimeout(() => {
                el.classList.remove("ring-2", "ring-(--accent)", "rounded-2xl");
            }, 1500);
        }
    }

    return (
        <div className="relative flex-1 min-h-0">
            <div
                ref={containerRef}
                onScroll={handleScroll}
                className="h-full overflow-y-auto p-4 space-y-3"
            >
                {hasMore && (
                    <div className="text-center py-2">
                        <button
                            type="button"
                            onClick={onLoadMoreAction}
                            className="text-xs text-(--text-muted) hover:text-(--accent)"
                        >
                            Загрузить ещё…
                        </button>
                    </div>
                )}

                {uniqueMessages.length === 0 ? (
                    <div className="text-center py-12 text-sm text-(--text-muted)">
                        Сообщений пока нет. Начните первым!
                    </div>
                ) : (
                    <>
                        {renderItems.map((item) =>
                            item.kind === "divider" ? (
                                <DateDivider key={item.key} date={item.date} />
                            ) : (
                                <div
                                    key={item.key}
                                    data-message-uuid={item.message.uuid}
                                >
                                    <MessageBubble
                                        message={item.message}
                                        currentUserUuid={currentUserUuid}
                                        isPinned={pinnedUuids?.has(
                                            item.message.uuid,
                                        )}
                                        pinnedScopes={
                                            pinnedScopesByMessageUuid.get(
                                                item.message.uuid,
                                            ) ?? []
                                        }
                                        replyToMessage={
                                            item.message.reply_to_uuid
                                                ? (messagesByUuid.get(
                                                      item.message
                                                          .reply_to_uuid,
                                                  ) ?? null)
                                                : null
                                        }
                                        onReplyAction={onReplyAction}
                                        onCopyAction={onCopyAction}
                                        onEditAction={onEditAction}
                                        onDeleteAction={onDeleteAction}
                                        onReactAction={onReactAction}
                                        onForwardAction={onForwardAction}
                                        onPinAction={onPinAction}
                                        onUnpinAction={(message, scope) =>
                                            onUnpinAction?.(message.uuid, scope)
                                        }
                                        onJumpToReplyAction={jumpToMessage}
                                        onPreviewFileAction={
                                            onPreviewFileAction
                                        }
                                    />
                                </div>
                            ),
                        )}
                    </>
                )}

                <div ref={bottomRef} />
            </div>

            <button
                type="button"
                onClick={scrollToBottom}
                aria-label="Перейти к актуальным сообщениям"
                title="К актуальным сообщениям"
                tabIndex={showScrollToBottom ? 0 : -1}
                aria-hidden={!showScrollToBottom}
                className={`
                    absolute bottom-5 right-5 z-20
                    flex h-[42px] w-[42px] items-center justify-center
                    rounded-full
                    border border-(--border)
                    bg-(--bg-card)/95
                    text-(--text-secondary)
                    shadow-md
                    backdrop-blur-md
                    transition-all duration-200 ease-out
                    hover:bg-(--bg-hover)
                    hover:text-(--accent)
                    hover:border-(--accent)/40
                    hover:shadow-lg
                    active:scale-90
                    focus-visible:outline-none
                    focus-visible:ring-2
                    focus-visible:ring-(--accent)
                    focus-visible:ring-offset-2
                    focus-visible:ring-offset-(--bg-card)
                    ${
                        showScrollToBottom
                            ? "translate-y-0 scale-100 opacity-100 pointer-events-auto"
                            : "translate-y-3 scale-90 opacity-0 pointer-events-none"
                    }
                `}
            >
                <svg
                    viewBox="0 0 24 24"
                    width="22"
                    height="22"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M12 5v14m-6-6 6 6 6-6"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </button>
        </div>
    );
}

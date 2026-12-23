"use client";

import { useMemo, useState } from "react";
import { List, Pin, X } from "lucide-react";

import type { PinnedMessageItem } from "@/lib/db/chat";

type PinnedBannerProps = {
    pinned: PinnedMessageItem[];
    onJumpAction: (messageUuid: string) => void;
    onOpenListAction: () => void;
};

function getAuthorName(item: PinnedMessageItem) {
    return (
        item.message.user?.full_name ||
        item.message.user?.username ||
        "Пользователь"
    );
}

function getPreview(item: PinnedMessageItem) {
    const content = item.message.content.trim();

    if (content) return content;

    const attachment = item.message.attachments[0]?.file;

    if (attachment?.mime?.startsWith("image/")) return "Фотография";
    if (attachment?.mime?.startsWith("video/")) return "Видео";

    return attachment?.name || "Вложение";
}

export function PinnedBanner({
    pinned,
    onJumpAction,
    onOpenListAction,
}: PinnedBannerProps) {
    const [dismissed, setDismissed] = useState(false);

    const sortedPinned = useMemo(
        () =>
            [...pinned].sort(
                (a, b) =>
                    new Date(b.pinned_at ?? 0).getTime() -
                    new Date(a.pinned_at ?? 0).getTime(),
            ),
        [pinned],
    );

    const current = sortedPinned[0];

    if (!current || dismissed) return null;

    return (
        <div
            className="
        flex min-w-0 items-center gap-2
        border-b border-(--border)
        bg-(--bg-card) px-3 py-2
      "
        >
            <button
                type="button"
                onClick={() => onJumpAction(current.uuid)}
                className="
          flex min-w-0 flex-1 items-center gap-3
          rounded-lg px-1 py-1 text-left
          transition-colors hover:bg-(--bg-hover)
        "
            >
                <div
                    className="
            flex h-9 w-9 shrink-0 items-center justify-center
            rounded-xl bg-(--accent-dim) text-(--accent)
          "
                >
                    <Pin size={17} />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold text-(--accent)">
                            {getAuthorName(current)}
                        </span>

                        {sortedPinned.length > 1 && (
                            <span className="shrink-0 text-[11px] text-(--text-muted)">
                                +{sortedPinned.length - 1}
                            </span>
                        )}
                    </div>

                    <p className="truncate text-sm text-(--text-secondary)">
                        {getPreview(current)}
                    </p>
                </div>
            </button>

            <button
                type="button"
                onClick={onOpenListAction}
                aria-label="Все закреплённые сообщения"
                title="Все закреплённые сообщения"
                className="
          flex h-9 w-9 shrink-0 items-center justify-center
          rounded-xl text-(--text-secondary)
          transition-colors hover:bg-(--bg-hover)
          hover:text-(--accent)
        "
            >
                <List size={19} />
            </button>

            {sortedPinned.length === 1 && (
                <button
                    type="button"
                    onClick={() => setDismissed(true)}
                    aria-label="Скрыть закреплённое сообщение"
                    title="Скрыть"
                    className="
            flex h-8 w-8 shrink-0 items-center justify-center
            rounded-lg text-(--text-muted)
            transition-colors hover:bg-(--bg-hover)
            hover:text-(--text)
          "
                >
                    <X size={16} />
                </button>
            )}
        </div>
    );
}


"use client";

import { useMemo, useState, useEffect } from "react";
import { List, Pin } from "lucide-react";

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
    if (attachment?.mime?.startsWith("audio/")) return "Аудио";

    return attachment?.name || "Вложение";
}

export function PinnedBanner({
    pinned,
    onJumpAction,
    onOpenListAction,
}: PinnedBannerProps) {
    const [currentIndex, setCurrentIndex] = useState(0);

    const sortedPinned = useMemo(
        () =>
            [...pinned].sort(
                (a, b) =>
                    new Date(b.pinned_at ?? 0).getTime() -
                    new Date(a.pinned_at ?? 0).getTime(),
            ),
        [pinned],
    );

    useEffect(() => {
        setCurrentIndex((index) =>
            sortedPinned.length === 0
                ? 0
                : Math.min(index, sortedPinned.length - 1),
        );
    }, [sortedPinned.length]);

    const current = sortedPinned[currentIndex];

    const handleNext = () => {
        if (!current || sortedPinned.length === 0) return;

        const nextIndex = (currentIndex + 1) % sortedPinned.length;

        setCurrentIndex(nextIndex);
        onJumpAction(sortedPinned[nextIndex].message.uuid);
    };

    if (!current) return null;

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
                onClick={handleNext}
                className="
                    flex min-w-0 flex-1 items-center gap-3
                    rounded-lg px-1 py-1 text-left
                    transition-colors hover:bg-(--bg-hover)
                "
                title={
                    sortedPinned.length > 1
                        ? "Перейти к следующему закреплённому сообщению"
                        : "Перейти к закреплённому сообщению"
                }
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
                                {currentIndex + 1} / {sortedPinned.length}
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
        </div>
    );
}

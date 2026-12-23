
"use client";

import { useEffect, useState } from "react";
import {
    Reply,
    Copy,
    Pencil,
    Trash2,
    Forward,
    Pin,
    PinOff,
} from "lucide-react";
import { EmojiPickerButton } from "./EmojiPickerButton";
import { useFloatingPosition } from "@/hooks/useFloatingPosition";

type PinScope = "self" | "everyone";

export type MessageContextMenuProps = {
    x: number;
    y: number;
    isOwn: boolean;
    onCloseAction: () => void;
    onReplyAction?: () => void;
    onCopyAction?: () => void;
    onEditAction?: () => void;
    onDeleteAction?: (scope: "self" | "everyone") => void;
    onReactAction?: (emoji: string) => void;
    onForwardAction?: () => void;
    onPinAction?: (scope: PinScope) => void;
    onUnpinAction?: (scope: PinScope) => void;
    pinnedScopes?: PinScope[];
};

const QUICK_EMOJI = ["👍", "❤️", "😂", "😮", "😢", "🔥"];

export function MessageContextMenu({
    x,
    y,
    isOwn,
    onCloseAction,
    onReplyAction,
    onCopyAction,
    onEditAction,
    onDeleteAction,
    onReactAction,
    onForwardAction,
    onPinAction,
    onUnpinAction,
    pinnedScopes = [],
}: MessageContextMenuProps) {
    const { ref: menuRef, pos } = useFloatingPosition({ x, y });

    const [pinSubmenu, setPinSubmenu] = useState(false);
    const [unpinSubmenu, setUnpinSubmenu] = useState(false);
    const [deleteSubmenu, setDeleteSubmenu] = useState(false);

    const isPinnedSelf = pinnedScopes.includes("self");
    const isPinnedEveryone = pinnedScopes.includes("everyone");

    const canPinSelf = !isPinnedSelf;
    const canPinEveryone = !isPinnedEveryone;

    const canUnpinSelf = isPinnedSelf;
    const canUnpinEveryone = isPinnedEveryone;

    useEffect(() => {
        const onMouseDown = (e: MouseEvent) => {
            if (
                menuRef.current &&
                !menuRef.current.contains(e.target as Node)
            ) {
                onCloseAction();
            }
        };

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onCloseAction();
            }
        };

        document.addEventListener("mousedown", onMouseDown);
        document.addEventListener("keydown", onKeyDown);

        return () => {
            document.removeEventListener("mousedown", onMouseDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [onCloseAction, menuRef]);

    function run(fn?: () => void) {
        fn?.();
        onCloseAction();
    }

    return (
        <div
            ref={menuRef}
            role="menu"
            className="fixed z-100 min-w-50 rounded-xl border border-(--border) bg-(--bg-card) shadow-2xl overflow-hidden"
            style={{ left: pos.x, top: pos.y }}
            onContextMenu={(e) => e.preventDefault()}
        >
            {onReactAction && (
                <div className="flex items-center gap-0.5 px-2 py-2 border-b border-(--border)">
                    {QUICK_EMOJI.map((emoji) => (
                        <button
                            key={emoji}
                            type="button"
                            onClick={() => run(() => onReactAction(emoji))}
                            className="w-8 h-8 rounded-lg hover:bg-(--bg-primary) text-lg flex items-center justify-center transition-colors"
                            title={`Реакция: ${emoji}`}
                        >
                            {emoji}
                        </button>
                    ))}

                    <EmojiPickerButton
                        variant="menu"
                        onEmojiAction={(emoji) =>
                            run(() => onReactAction(emoji))
                        }
                    />
                </div>
            )}

            <div className="py-1">
                {onReplyAction && (
                    <MenuItem
                        icon={<Reply size={14} />}
                        label="Ответить"
                        onClickAction={() => run(onReplyAction)}
                    />
                )}

                {onForwardAction && (
                    <MenuItem
                        icon={<Forward size={14} />}
                        label="Переслать"
                        onClickAction={() => run(onForwardAction)}
                    />
                )}

                {onPinAction && (canPinSelf || canPinEveryone) && (
                    <>
                        <MenuItem
                            icon={<Pin size={14} />}
                            label="Закрепить"
                            onClickAction={() => {
                                setPinSubmenu((value) => !value);
                                setUnpinSubmenu(false);
                            }}
                            trailing={pinSubmenu ? "▾" : "▸"}
                        />

                        {pinSubmenu && (
                            <div className="pl-3">
                                {canPinSelf && (
                                    <MenuItem
                                        icon={<Pin size={12} />}
                                        label="У себя"
                                        onClickAction={() =>
                                            run(() => onPinAction("self"))
                                        }
                                    />
                                )}

                                {canPinEveryone && (
                                    <MenuItem
                                        icon={<Pin size={12} />}
                                        label="У всех"
                                        onClickAction={() =>
                                            run(() => onPinAction("everyone"))
                                        }
                                    />
                                )}
                            </div>
                        )}
                    </>
                )}

                {onUnpinAction &&
                    (canUnpinSelf || canUnpinEveryone) && (
                        <>
                            <MenuItem
                                icon={<PinOff size={14} />}
                                label="Открепить"
                                onClickAction={() => {
                                    setUnpinSubmenu((value) => !value);
                                    setPinSubmenu(false);
                                }}
                                trailing={unpinSubmenu ? "▾" : "▸"}
                                danger
                            />

                            {unpinSubmenu && (
                                <div className="pl-3">
                                    {canUnpinSelf && (
                                        <MenuItem
                                            icon={<PinOff size={12} />}
                                            label="У себя"
                                            onClickAction={() =>
                                                run(() =>
                                                    onUnpinAction("self"),
                                                )
                                            }
                                            danger
                                        />
                                    )}

                                    {canUnpinEveryone && (
                                        <MenuItem
                                            icon={<PinOff size={12} />}
                                            label="У всех"
                                            onClickAction={() =>
                                                run(() =>
                                                    onUnpinAction("everyone"),
                                                )
                                            }
                                            danger
                                        />
                                    )}
                                </div>
                            )}
                        </>
                    )}

                {onCopyAction && (
                    <MenuItem
                        icon={<Copy size={14} />}
                        label="Копировать текст"
                        onClickAction={() => run(onCopyAction)}
                    />
                )}

                {isOwn && onEditAction && (
                    <MenuItem
                        icon={<Pencil size={14} />}
                        label="Редактировать"
                        onClickAction={() => run(onEditAction)}
                    />
                )}

                {onDeleteAction && (
                    <>
                        <MenuItem
                            icon={<Trash2 size={14} />}
                            label="Удалить"
                            onClickAction={() =>
                                setDeleteSubmenu((value) => !value)
                            }
                            trailing={deleteSubmenu ? "▾" : "▸"}
                            danger
                        />

                        {deleteSubmenu && (
                            <div className="pl-3">
                                <MenuItem
                                    icon={<Trash2 size={12} />}
                                    label="У себя"
                                    onClickAction={() =>
                                        run(() => onDeleteAction("self"))
                                    }
                                    danger
                                />

                                {isOwn && (
                                    <MenuItem
                                        icon={<Trash2 size={12} />}
                                        label="У всех"
                                        onClickAction={() =>
                                            run(() =>
                                                onDeleteAction("everyone"),
                                            )
                                        }
                                        danger
                                    />
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

function MenuItem({
    icon,
    label,
    onClickAction,
    danger,
    trailing,
}: {
    icon: React.ReactNode;
    label: string;
    onClickAction: () => void;
    danger?: boolean;
    trailing?: string;
}) {
    return (
        <button
            type="button"
            onClick={onClickAction}
            className={`w-full flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
                danger
                    ? "text-red-400 hover:bg-red-500/10"
                    : "text-(--text-primary) hover:bg-(--bg-primary)"
            }`}
        >
            <span className={danger ? "text-red-400" : "text-(--text-muted)"}>
                {icon}
            </span>
            <span className="flex-1 text-left">{label}</span>
            {trailing && (
                <span className="text-(--text-muted)">{trailing}</span>
            )}
        </button>
    );
}

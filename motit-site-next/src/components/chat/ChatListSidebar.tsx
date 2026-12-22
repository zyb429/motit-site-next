// src/components/chat/ChatListSidebar.tsx
"use client";

import {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import { ChatList } from "./ChatList";
import { NewChatDialog } from "./NewChatDialog";
import { ChatContextMenu } from "./ChatContextMenu";
import { useChatSocket } from "@/hooks/useChatSocket";
import type { ChatListItem } from "@/lib/db/chat";
import type { NewMessageHandler } from "@/hooks/useChatSocket";

function sortChats(items: ChatListItem[]): ChatListItem[] {
  return [...items].sort((a, b) => {
    // Закреплённые чаты всегда выше обычных.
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

  const [chats, setChats] = useState(initialChats);
  const [showNewDialog, setShowNewDialog] = useState(false);

  const [menu, setMenu] = useState<{
    chat: ChatListItem;
    x: number;
    y: number;
  } | null>(null);

  // Защита от перезаписи свежих Socket.IO-событий
  // результатом более старого запроса списка чатов.
  const messageRevisionRef = useRef(0);
  const refreshRequestRef = useRef(0);

  const refreshChats = useCallback(async () => {
    const requestId = ++refreshRequestRef.current;
    const revisionAtStart = messageRevisionRef.current;

    try {
      const res = await fetch("/api/chat/chats");

      if (!res.ok) return;

      const data = await res.json();

      // Если после начала запроса пришло новое сообщение,
      // не перезаписываем актуальное состояние устаревшими данными.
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
  }, []);

  // Обновляем роли и список чатов при входе.
  useEffect(() => {
    void refreshChats();
  }, [currentUserUuid, refreshChats]);

  const chatUuids = useMemo(
    () => chats.map((c) => c.uuid).sort(),
    [chats],
  );

  useChatSocket({
    userUuid: currentUserUuid,
    chatUuids,

    onMessageAction: useCallback<NewMessageHandler>(
      (msg) => {
        const isMine = msg.user?.uuid === currentUserUuid;
        const createdAt = new Date(msg.created_at);

        // Сообщение новее любого запроса, начатого ранее.
        messageRevisionRef.current += 1;

        setChats((prev) => {
          const index = prev.findIndex(
            (chat) => chat.uuid === msg.chat_uuid,
          );

          // Чата нет в текущем списке.
          if (index === -1) return prev;

          const currentChat = prev[index];

          const nextUser =
            msg.kind === "system" || msg.kind === "status_change"
              ? (msg.user ?? currentChat.last_message?.user ?? null)
              : (msg.user ?? null);

          const updatedChat: ChatListItem = {
            ...currentChat,

            // Обновляем время последнего сообщения.
            last_message_at: createdAt,

            // Обновляем превью.
            last_message: {
              content: msg.content,
              kind: msg.kind as
                | "text"
                | "file"
                | "system"
                | "status_change",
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

            // Собственные сообщения не увеличивают счётчик.
            unread_count: isMine
              ? currentChat.unread_count
              : currentChat.unread_count + 1,
          };

          const next = [...prev];
          next[index] = updatedChat;

          // Пересортировываем список:
          // закреплённые выше, остальные по времени сообщения.
          return sortChats(next);
        });
      },
      [currentUserUuid],
    ),

    onChatRemovedAction: useCallback(
      (payload: { event: "chat:removed"; chatUuid: string }) => {
        setChats((prev) =>
          prev.filter((c) => c.uuid !== payload.chatUuid),
        );

        if (
          typeof window !== "undefined" &&
          window.location.pathname.includes(payload.chatUuid)
        ) {
          router.push(basePath);
        }
      },
      [router, basePath],
    ),

    onChatUpdatedAction: useCallback(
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
            prev.map((c) =>
              c.uuid === payload.chatUuid
                ? { ...c, ...payload.patch }
                : c,
            ),
          ),
        );
      },
      [],
    ),

    onChatCreatedAction: useCallback(() => {
      void refreshChats();
    }, [refreshChats]),
  });

  function handleCreated(chatUuid: string) {
    setShowNewDialog(false);
    void refreshChats();
    router.push(`${basePath}/${chatUuid}`);
  }

  async function openSaved() {
    const res = await fetch("/api/chat/chats/saved", {
      method: "POST",
    });

    if (res.ok) {
      const data = await res.json();
      router.push(`${basePath}/${data.data.uuid}`);
      void refreshChats();
    }
  }

  async function handlePin(chat: ChatListItem) {
    const next = !chat.is_pinned;

    setChats((prev) =>
      sortChats(
        prev.map((c) =>
          c.uuid === chat.uuid
            ? { ...c, is_pinned: next }
            : c,
        ),
      ),
    );

    const res = await fetch(`/api/chat/chats/${chat.uuid}/pin`, {
      method: "POST",
    });

    if (!res.ok) {
      setChats((prev) =>
        sortChats(
          prev.map((c) =>
            c.uuid === chat.uuid
              ? { ...c, is_pinned: !next }
              : c,
          ),
        ),
      );
    } else {
      void refreshChats();
    }
  }

  async function handleMute(chat: ChatListItem) {
    const next = !chat.is_muted;

    setChats((prev) =>
      prev.map((c) =>
        c.uuid === chat.uuid
          ? { ...c, is_muted: next }
          : c,
      ),
    );

    const res = await fetch(`/api/chat/chats/${chat.uuid}/mute`, {
      method: "POST",
    });

    if (!res.ok) {
      setChats((prev) =>
        prev.map((c) =>
          c.uuid === chat.uuid
            ? { ...c, is_muted: !next }
            : c,
        ),
      );
    }
  }

  async function handleMarkUnread(chat: ChatListItem) {
    setChats((prev) =>
      prev.map((c) =>
        c.uuid === chat.uuid
          ? { ...c, unread_count: Math.max(c.unread_count, 1) }
          : c,
      ),
    );

    const res = await fetch(`/api/chat/chats/${chat.uuid}/unread`, {
      method: "POST",
    });

    if (!res.ok) {
      setChats((prev) =>
        prev.map((c) =>
          c.uuid === chat.uuid
            ? { ...c, unread_count: chat.unread_count }
            : c,
        ),
      );
    }
  }

  async function handleMarkRead(chat: ChatListItem) {
    setChats((prev) =>
      prev.map((c) =>
        c.uuid === chat.uuid
          ? { ...c, unread_count: 0 }
          : c,
      ),
    );

    const res = await fetch(`/api/chat/chats/${chat.uuid}/read`, {
      method: "POST",
    });

    if (!res.ok) {
      setChats((prev) =>
        prev.map((c) =>
          c.uuid === chat.uuid
            ? { ...c, unread_count: chat.unread_count }
            : c,
        ),
      );
    }
  }

  async function handleDelete(
    chat: ChatListItem,
    scope: "self" | "everyone",
  ) {
    const label =
      scope === "everyone"
        ? `Удалить чат «${chat.name ?? "без названия"}» у всех?`
        : `Удалить чат «${chat.name ?? "без названия"}» у себя?`;

    if (!confirm(label)) return;

    const res = await fetch(
      `/api/chat/chats/${chat.uuid}?scope=${scope}`,
      { method: "DELETE" },
    );

    if (res.ok) {
      setChats((prev) =>
        prev.filter((c) => c.uuid !== chat.uuid),
      );

      if (
        typeof window !== "undefined" &&
        window.location.pathname.includes(chat.uuid)
      ) {
        router.push(basePath);
      }
    } else {
      const d = await res.json().catch(() => ({}));

      alert(
        typeof d.error === "string"
          ? d.error
          : "Не удалось удалить чат",
      );
    }
  }

  async function handleLeave(chat: ChatListItem) {
    if (
      !confirm(`Покинуть чат «${chat.name ?? "без названия"}»?`)
    ) {
      return;
    }

    const res = await fetch(
      `/api/chat/chats/${chat.uuid}/leave`,
      { method: "POST" },
    );

    if (res.ok) {
      setChats((prev) =>
        prev.filter((c) => c.uuid !== chat.uuid),
      );

      if (
        typeof window !== "undefined" &&
        window.location.pathname.includes(chat.uuid)
      ) {
        router.push(basePath);
      }
    } else {
      const d = await res.json().catch(() => ({}));

      alert(
        typeof d.error === "string"
          ? d.error
          : "Не удалось покинуть чат",
      );
    }
  }

  function handleChatClick(chat: ChatListItem) {
    if (chat.unread_count > 0) {
      setChats((prev) =>
        prev.map((c) =>
          c.uuid === chat.uuid
            ? { ...c, unread_count: 0 }
            : c,
        ),
      );
    }
  }

  // Контекстное меню всегда получает актуальный объект чата.
  const menuChat = menu
    ? chats.find((c) => c.uuid === menu.chat.uuid) ?? menu.chat
    : null;

  return (
    <>
      <ChatList
        chats={chats}
        currentUserUuid={currentUserUuid}
        basePath={basePath}
        onNewChatAction={() => setShowNewDialog(true)}
        onSavedAction={openSaved}
        onContextMenuAction={(chat, x, y) =>
          setMenu({ chat, x, y })
        }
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
          onDeleteAction={(scope) =>
            handleDelete(menuChat, scope)
          }
          onLeaveAction={() => handleLeave(menuChat)}
        />
      )}
    </>
  );
}

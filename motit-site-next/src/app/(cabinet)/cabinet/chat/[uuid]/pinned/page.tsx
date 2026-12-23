import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import {
    getChatByUuid,
    listPinnedMessages,
    listChatsForUser,
} from "@/lib/db/chat";

import { PinnedMessagesList } from "@/components/chat/PinnedMessagesList";

export const dynamic = "force-dynamic";

export default async function PinnedMessagesPage({
    params,
}: {
    params: Promise<{ uuid: string }>;
}) {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/login");
    }

    const { uuid } = await params;

    const chat = await getChatByUuid(uuid, user.uuid);

    if (!chat) {
        notFound();
    }

    const [pinned, chats] = await Promise.all([
        listPinnedMessages(uuid, user.uuid),
        listChatsForUser(user.uuid),
    ]);

    const otherMember = chat.members.find(
        (member) => member.user.uuid !== user.uuid,
    );

    const chatName =
        chat.name ||
        (chat.kind === "direct"
            ? otherMember?.user.full_name ||
              otherMember?.user.username ||
              "Личный чат"
            : "Чат");

    return (
        <PinnedMessagesList
            chatUuid={chat.uuid}
            basePath="/cabinet/chat"
            initialPinned={pinned}
            chatName={chatName}
            currentUserUuid={user.uuid}
            chats={chats}
        />
    );
}

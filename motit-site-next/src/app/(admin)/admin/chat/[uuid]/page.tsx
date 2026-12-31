import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { getChatByUuid, getMessages, getMessageByUuid } from "@/lib/db/chat";

import { ChatView } from "@/components/chat/ChatView";

export const dynamic = "force-dynamic";

export default async function ChatPage({
    params,
    searchParams,
}: {
    params: Promise<{ uuid: string }>;
    searchParams: Promise<{ message?: string }>;
}) {
    const user = await getCurrentUser();

    if (!user) return null;

    const { uuid } = await params;
    const { message: targetMessageUuid } = await searchParams;

    const chat = await getChatByUuid(uuid, user.uuid);

    if (!chat) {
        redirect("/admin/chat");
    }

    let messages;

    if (targetMessageUuid) {
        const targetMessage = await getMessageByUuid(
            uuid,
            targetMessageUuid,
            user.uuid,
        );

        if (targetMessage?.created_at) {
            const olderMessages = await getMessages(uuid, user.uuid, {
                before: targetMessage.created_at.toISOString(),
                limit: 24,
            });

            messages = [...olderMessages.reverse(), targetMessage];
        } else {
            messages = await getMessages(uuid, user.uuid, {
                limit: 50,
            });

            messages.reverse();
        }
    } else {
        messages = await getMessages(uuid, user.uuid, {
            limit: 50,
        });

        messages.reverse();
    }

    return (
        <ChatView
            key={chat.uuid}
            chat={{
                uuid: chat.uuid,
                kind: chat.kind,
                name: chat.name,
                members: chat.members.map((member) => ({
                    uuid: member.uuid,
                    user: member.user,
                })),
                ticket: chat.ticket ?? null,
            }}
            currentUserUuid={user.uuid}
            initialMessages={messages}
            basePath="/admin/chat"
            isAdmin
        />
    );
}

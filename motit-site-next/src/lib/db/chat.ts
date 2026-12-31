// src/lib/db/chat.ts
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { serialize } from "@/lib/serialize";
import { copyPrivateS3Object, deletePrivateS3Object } from "@/lib/s3";

// --------------------------------------------
// Типы
// --------------------------------------------
export type ChatKind =
    "direct" | "group" | "channel" | "private_channel" | "ticket" | "saved";

export type ChatMemberRole = "owner" | "admin" | "member";
export type MessageKind = "text" | "file" | "system" | "status_change";

export type ChatListItem = {
    uuid: string;
    kind: ChatKind;
    name: string | null;
    description: string | null;
    avatar_url: string | null;
    is_archived: boolean;
    last_message_at: Date | null;
    unread_count: number;
    is_pinned: boolean;
    is_muted: boolean;
    role: ChatMemberRole;

    // Последнее сообщение
    last_message: {
        content: string;
        kind: MessageKind;
        created_at: Date | null;
        user: {
            uuid: string;
            full_name: string | null;
            username: string | null;
        } | null;

        // Вложения последнего сообщения
        attachments: Array<{
            uuid: string;
            file: {
                id: number;
                uuid: string;
                name: string;
                mime: string | null;
                size: number | null;
            };
        }>;

        // Информация о пересылке
        forwarded_from_message_uuid: string | null;
        forwarded_from_chat_uuid: string | null;
        forwarded_from_user_uuid: string | null;
    } | null;

    // Участники (для direct — собеседник)
    members: Array<{
        uuid: string;
        user: {
            uuid: string;
            full_name: string | null;
            username: string | null;
            avatar_url: string | null;
        };
    }>;
};

export type ChatMessageItem = {
    uuid: string;
    chat_uuid: string;
    kind: MessageKind;
    content: string;
    reply_to_uuid: string | null;
    edited_at: Date | null;
    deleted_at: Date | null;
    deleted_by?: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    } | null;
    created_at: Date | null;
    user: {
        uuid: string;
        full_name: string | null;
        username: string | null;
        avatar_url: string | null;
    } | null;
    attachments: Array<{
        uuid: string;
        file: {
            id: number;
            uuid: string;
            name: string;
            url: string;
            mime: string | null;
            size: number | null;
        };
    }>;
    reactions: Array<{ emoji: string; user_uuid: string }>;
    read_receipts: Array<{ user_uuid: string; read_at: Date | null }>;

    forwarded_from_message_uuid: string | null;
    forwarded_from_chat_uuid: string | null;
    forwarded_from_user_uuid: string | null;
};

export type PinnedMessageScope = "self" | "everyone";

export type PinnedMessageItem = {
    uuid: string;
    scope: PinnedMessageScope;
    message: ChatMessageItem;
    pinned_by: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    } | null;
    pinned_at: Date | null;
};

// --------------------------------------------
// Проверка доступа
// --------------------------------------------
async function assertChatMember(chatUuid: string, userUuid: string) {
    const member = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: userUuid },
        },
    });

    if (!member) throw new Error("Нет доступа к этому чату");

    return member;
}

// --------------------------------------------
// Список чатов пользователя
// --------------------------------------------
export async function listChatsForUser(
    userUuid: string,
): Promise<ChatListItem[]> {
    const memberships = await prisma.chat_members.findMany({
        where: {
            user_uuid: userUuid,
            hidden_at: null,
            chat: {
                is_archived: false,
            },
        },
        include: {
            chat: {
                include: {
                    members: {
                        include: {
                            user: {
                                select: {
                                    uuid: true,
                                    full_name: true,
                                    username: true,
                                    avatar_url: true,
                                    avatar: {
                                        select: {
                                            url: true,
                                        },
                                    },
                                },
                            },
                        },
                    },

                    messages: {
                        where: {
                            deleted_at: null,
                        },
                        orderBy: {
                            created_at: "desc",
                        },
                        take: 1,
                        include: {
                            user: {
                                select: {
                                    uuid: true,
                                    full_name: true,
                                    username: true,
                                },
                            },

                            attachments: {
                                include: {
                                    file: {
                                        select: {
                                            id: true,
                                            uuid: true,
                                            name: true,
                                            mime: true,
                                            size: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        orderBy: [
            {
                is_pinned: "desc",
            },
            {
                chat: {
                    last_message_at: "desc",
                },
            },
        ],
    });

    return memberships.map((m) => {
        const last = m.chat.messages[0];

        return {
            uuid: m.chat.uuid,
            kind: m.chat.kind as ChatKind,
            name: m.chat.name,
            description: m.chat.description,
            avatar_url: m.chat.avatar_url,
            is_archived: m.chat.is_archived,
            last_message_at: m.chat.last_message_at,
            unread_count: m.unread_count,
            is_pinned: m.is_pinned,
            is_muted: m.is_muted,
            role: m.role as ChatMemberRole,

            last_message: last
                ? {
                      content: last.content,
                      kind: last.kind as MessageKind,
                      created_at: last.created_at,
                      user: last.user,

                      attachments: last.attachments.map((attachment) => ({
                          uuid: attachment.uuid,
                          file: {
                              id: attachment.file.id,
                              uuid: attachment.file.uuid,
                              name: attachment.file.name,
                              mime: attachment.file.mime,
                              size: attachment.file.size,
                          },
                      })),

                      // Информация о пересылке
                      forwarded_from_message_uuid:
                          last.forwarded_from_message_uuid,
                      forwarded_from_chat_uuid: last.forwarded_from_chat_uuid,
                      forwarded_from_user_uuid: last.forwarded_from_user_uuid,
                  }
                : null,

            members: m.chat.members.map((cm) => ({
                uuid: cm.uuid,
                user: {
                    uuid: cm.user.uuid,
                    full_name: cm.user.full_name,
                    username: cm.user.username,
                    avatar_url:
                        cm.user.avatar_url ?? cm.user.avatar?.url ?? null,
                },
            })),
        };
    });
}

// --------------------------------------------
// Детали чата
// --------------------------------------------
export type ChatDetailMember = {
    uuid: string;
    user: {
        uuid: string;
        full_name: string | null;
        username: string | null;
        avatar_url: string | null;
    };
    role: ChatMemberRole;
    is_muted: boolean;
    is_pinned: boolean;
    joined_at: Date | null;
};

export type ChatDetail = {
    uuid: string;
    kind: ChatKind;
    name: string | null;
    description: string | null;
    avatar_url: string | null;
    is_archived: boolean;
    created_at: Date | null;
    updated_at: Date | null;
    last_message_at: Date | null;
    ticket: { uuid: string; title: string } | null;

    // свойства ТЕКУЩЕГО пользователя (из его membership)
    role: ChatMemberRole;
    is_muted: boolean;
    is_pinned: boolean;
    last_read_at: Date | null;
    unread_count: number;

    created_by_uuid: string | null;
    created_by: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    } | null;

    members: ChatDetailMember[];
};

export async function getChatByUuid(
    uuid: string,
    userUuid: string,
): Promise<ChatDetail | null> {
    const membership = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: uuid, user_uuid: userUuid },
        },
    });

    if (!membership) return null;

    const chat = await prisma.chats.findUnique({
        where: { uuid },
        include: {
            members: {
                include: {
                    user: {
                        select: {
                            uuid: true,
                            full_name: true,
                            username: true,
                            avatar_url: true,
                            avatar: { select: { url: true } },
                        },
                    },
                },
            },
            created_by: {
                select: { uuid: true, full_name: true, username: true },
            },
            ticket: {
                select: { uuid: true, title: true },
            },
        },
    });

    if (!chat) return null;

    return {
        uuid: chat.uuid,
        kind: chat.kind as ChatKind,
        name: chat.name,
        description: chat.description,
        avatar_url: chat.avatar_url,
        is_archived: chat.is_archived,
        created_at: chat.created_at,
        updated_at: chat.updated_at,
        last_message_at: chat.last_message_at,

        role: membership.role as ChatMemberRole,
        is_muted: membership.is_muted,
        is_pinned: membership.is_pinned,
        last_read_at: membership.last_read_at,
        unread_count: membership.unread_count,

        created_by_uuid: chat.created_by_uuid,
        created_by: chat.created_by,

        members: chat.members.map((m) => ({
            uuid: m.uuid,
            user: {
                uuid: m.user.uuid,
                full_name: m.user.full_name,
                username: m.user.username,
                avatar_url: m.user.avatar_url ?? m.user.avatar?.url ?? null,
            },
            role: m.role as ChatMemberRole,
            is_muted: m.is_muted,
            is_pinned: m.is_pinned,
            joined_at: m.joined_at,
        })),

        ticket: chat.ticket
            ? { uuid: chat.ticket.uuid, title: chat.ticket.title }
            : null,
    };
}

// --------------------------------------------
// ЛС: создать или получить существующий
// --------------------------------------------
export async function getOrCreateDirectChat(userA: string, userB: string) {
    if (userA === userB) throw new Error("Нельзя создать чат с самим собой");
    if (!userA || !userB) throw new Error("Не указаны участники");

    const [a, b] = [userA, userB].sort();
    const directKey = `${a}:${b}`;

    const existing = await prisma.chats.findUnique({
        where: { direct_key: directKey },
    });

    if (existing) return serialize(existing);

    return prisma.$transaction(async (tx) => {
        const chat = await tx.chats.create({
            data: {
                uuid: randomUUID(),
                kind: "direct",
                direct_key: directKey,
                created_by_uuid: userA,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });

        await tx.chat_members.createMany({
            data: [
                {
                    uuid: randomUUID(),
                    chat_uuid: chat.uuid,
                    user_uuid: userA,
                    role: "member",
                },
                {
                    uuid: randomUUID(),
                    chat_uuid: chat.uuid,
                    user_uuid: userB,
                    role: "member",
                },
            ],
        });

        return serialize(chat);
    });
}

// --------------------------------------------
// Группа
// --------------------------------------------
export async function createGroupChat(params: {
    name: string;
    creatorUuid: string;
    memberUuids: string[];
    description?: string;
}) {
    const { name, creatorUuid, memberUuids, description } = params;

    if (!name.trim()) throw new Error("Укажите название группы");

    const uniqueMembers = [
        ...new Set(memberUuids.filter((u) => u !== creatorUuid)),
    ];

    if (uniqueMembers.length === 0) {
        throw new Error("Добавьте хотя бы одного участника");
    }

    return prisma.$transaction(async (tx) => {
        const chat = await tx.chats.create({
            data: {
                uuid: randomUUID(),
                kind: "group",
                name: name.trim(),
                description: description?.trim() || null,
                created_by_uuid: creatorUuid,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });

        await tx.chat_members.createMany({
            data: [
                {
                    uuid: randomUUID(),
                    chat_uuid: chat.uuid,
                    user_uuid: creatorUuid,
                    role: "owner",
                },
                ...uniqueMembers.map((uuid) => ({
                    uuid: randomUUID(),
                    chat_uuid: chat.uuid,
                    user_uuid: uuid,
                    role: "member" as const,
                })),
            ],
        });

        return serialize(chat);
    });
}

// --------------------------------------------
// Канал (публичный или приватный)
// --------------------------------------------
export async function createChannel(params: {
    name: string;
    creatorUuid: string;
    isPrivate: boolean;
    description?: string;
}) {
    const { name, creatorUuid, isPrivate, description } = params;

    if (!name.trim()) throw new Error("Укажите название канала");

    return prisma.$transaction(async (tx) => {
        const chat = await tx.chats.create({
            data: {
                uuid: randomUUID(),
                kind: isPrivate ? "private_channel" : "channel",
                name: name.trim(),
                description: description?.trim() || null,
                created_by_uuid: creatorUuid,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });

        await tx.chat_members.create({
            data: {
                uuid: randomUUID(),
                chat_uuid: chat.uuid,
                user_uuid: creatorUuid,
                role: "owner",
            },
        });

        return serialize(chat);
    });
}

// --------------------------------------------
// Сообщения: чтение с пагинацией
// --------------------------------------------
export async function getMessages(
    chatUuid: string,
    userUuid: string,
    opts: { before?: string; limit?: number } = {},
): Promise<ChatMessageItem[]> {
    const membership = await assertChatMember(chatUuid, userUuid);

    const { before, limit = 50 } = opts;

    const createdAtFilter: { gte?: Date; lt?: Date } = {};

    if (membership.history_visible_from) {
        createdAtFilter.gte = membership.history_visible_from;
    }

    if (before) {
        createdAtFilter.lt = new Date(before);
    }

    const rows = await prisma.chat_messages.findMany({
        where: {
            chat_uuid: chatUuid,
            deleted_at: null,
            deletions: { none: { user_uuid: userUuid } },
            ...(Object.keys(createdAtFilter).length > 0
                ? { created_at: createdAtFilter }
                : {}),
        },
        orderBy: { created_at: "desc" },
        take: limit,
        include: {
            user: {
                select: {
                    uuid: true,
                    full_name: true,
                    username: true,
                    avatar_url: true,
                    avatar: { select: { url: true } },
                },
            },
            attachments: {
                include: {
                    file: {
                        select: {
                            id: true,
                            uuid: true,
                            name: true,
                            url: true,
                            mime: true,
                            size: true,
                        },
                    },
                },
            },
            reactions: {
                select: { emoji: true, user_uuid: true },
            },
            read_receipts: {
                select: { user_uuid: true, read_at: true },
            },
        },
    });

    return rows.map((m) => ({
        uuid: m.uuid,
        chat_uuid: m.chat_uuid,
        kind: m.kind as MessageKind,
        content: m.content,
        reply_to_uuid: m.reply_to_uuid,
        edited_at: m.edited_at,
        deleted_at: m.deleted_at,
        created_at: m.created_at,
        user: m.user
            ? {
                  uuid: m.user.uuid,
                  full_name: m.user.full_name,
                  username: m.user.username,
                  avatar_url: m.user.avatar_url ?? m.user.avatar?.url ?? null,
              }
            : null,
        attachments: m.attachments.map((a) => ({
            uuid: a.uuid,
            file: a.file,
        })),
        reactions: m.reactions,
        read_receipts: m.read_receipts,
        forwarded_from_message_uuid: m.forwarded_from_message_uuid,
        forwarded_from_chat_uuid: m.forwarded_from_chat_uuid,
        forwarded_from_user_uuid: m.forwarded_from_user_uuid,
    }));
}

// --------------------------------------------
// Отправить сообщение
// --------------------------------------------
export async function sendMessage(params: {
    chatUuid: string;
    userUuid: string;
    content: string;
    kind?: MessageKind;
    replyToUuid?: string;
    attachmentFileIds?: number[];
}): Promise<ChatMessageItem> {
    const {
        chatUuid,
        userUuid,
        content,
        kind = "text",
        replyToUuid,
        attachmentFileIds,
    } = params;

    const normalizedContent = content.trim();
    const fileIds = [...new Set(attachmentFileIds ?? [])];

    if (!normalizedContent && fileIds.length === 0) {
        throw new Error("Пустое сообщение");
    }

    if (fileIds.length !== (attachmentFileIds?.length ?? 0)) {
        throw new Error("Список вложений содержит дубликаты");
    }

    if (fileIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
        throw new Error("Некорректный ID вложения");
    }

    return prisma.$transaction(async (tx) => {
        const member = await tx.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: userUuid,
                },
            },
            select: {
                id: true,
            },
        });

        if (!member) {
            throw new Error("Нет доступа к этому чату");
        }

        if (replyToUuid) {
            const replyMessage = await tx.chat_messages.findFirst({
                where: {
                    uuid: replyToUuid,
                    chat_uuid: chatUuid,
                    deleted_at: null,
                },
                select: {
                    uuid: true,
                },
            });

            if (!replyMessage) {
                throw new Error("Сообщение для ответа не найдено");
            }
        }

        if (fileIds.length > 0) {
            const files = await tx.files.findMany({
                where: {
                    id: {
                        in: fileIds,
                    },
                    provider: "s3",
                    folder_path: `chat/${chatUuid}`,
                    url: {
                        startsWith: `/private-files/chat/${chatUuid}/`,
                    },
                },
                select: {
                    id: true,
                },
            });

            if (files.length !== fileIds.length) {
                throw new Error(
                    "Одно или несколько вложений не принадлежат этому чату",
                );
            }
        }

        const now = new Date();

        const message = await tx.chat_messages.create({
            data: {
                uuid: randomUUID(),
                chat_uuid: chatUuid,
                user_uuid: userUuid,
                kind,
                content: normalizedContent,
                reply_to_uuid: replyToUuid ?? null,
                created_at: now,

                ...(fileIds.length > 0
                    ? {
                          attachments: {
                              create: fileIds.map((fileId) => ({
                                  uuid: randomUUID(),
                                  file_id: fileId,
                                  created_at: now,
                              })),
                          },
                      }
                    : {}),
            },
            include: {
                user: {
                    select: {
                        uuid: true,
                        full_name: true,
                        username: true,
                        avatar_url: true,
                        avatar: {
                            select: {
                                url: true,
                            },
                        },
                    },
                },
                attachments: {
                    include: {
                        file: {
                            select: {
                                id: true,
                                uuid: true,
                                name: true,
                                url: true,
                                mime: true,
                                size: true,
                            },
                        },
                    },
                },
                reactions: {
                    select: {
                        emoji: true,
                        user_uuid: true,
                    },
                },
                read_receipts: {
                    select: {
                        user_uuid: true,
                        read_at: true,
                    },
                },
            },
        });

        await tx.chats.update({
            where: {
                uuid: chatUuid,
            },
            data: {
                last_message_at: now,
                updated_at: now,
            },
        });

        await tx.chat_members.updateMany({
            where: {
                chat_uuid: chatUuid,
                user_uuid: {
                    not: userUuid,
                },
            },
            data: {
                unread_count: {
                    increment: 1,
                },
            },
        });

        await tx.chat_members.update({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: userUuid,
                },
            },
            data: {
                last_read_at: now,
                unread_count: 0,
            },
        });

        return {
            uuid: message.uuid,
            chat_uuid: message.chat_uuid,
            kind: message.kind as MessageKind,
            content: message.content,
            reply_to_uuid: message.reply_to_uuid,
            edited_at: message.edited_at,
            deleted_at: message.deleted_at,
            created_at: message.created_at,

            user: message.user
                ? {
                      uuid: message.user.uuid,
                      full_name: message.user.full_name,
                      username: message.user.username,
                      avatar_url:
                          message.user.avatar_url ??
                          message.user.avatar?.url ??
                          null,
                  }
                : null,

            attachments: message.attachments.map((attachment) => ({
                uuid: attachment.uuid,
                file: attachment.file,
            })),

            reactions: message.reactions,
            read_receipts: message.read_receipts,

            forwarded_from_message_uuid: message.forwarded_from_message_uuid,
            forwarded_from_chat_uuid: message.forwarded_from_chat_uuid,
            forwarded_from_user_uuid: message.forwarded_from_user_uuid,
        };
    });
}

// --------------------------------------------
// Удаление сообщения
// --------------------------------------------
export async function deleteMessageForUser(
    messageUuid: string,
    userUuid: string,
    scope: "self" | "everyone",
) {
    const message = await prisma.chat_messages.findUnique({
        where: { uuid: messageUuid },
        select: { user_uuid: true, chat_uuid: true },
    });

    if (!message) throw new Error("Сообщение не найдено");

    if (scope === "everyone") {
        if (message.user_uuid !== userUuid) {
            throw new Error("Только автор может удалить для всех");
        }

        const user = await prisma.users.findUnique({
            where: { uuid: userUuid },
            select: { uuid: true, full_name: true, username: true },
        });

        await prisma.chat_messages.update({
            where: { uuid: messageUuid },
            data: { deleted_at: new Date(), content: "" },
        });

        return {
            scope: "everyone" as const,
            chatUuid: message.chat_uuid,
            deletedBy: user,
        };
    }

    await prisma.chat_message_deletions.upsert({
        where: {
            message_uuid_user_uuid: {
                message_uuid: messageUuid,
                user_uuid: userUuid,
            },
        },
        create: {
            message_uuid: messageUuid,
            user_uuid: userUuid,
            created_at: new Date(),
        },
        update: {},
    });

    return {
        scope: "self" as const,
        chatUuid: message.chat_uuid,
        deletedBy: null,
    };
}

// --------------------------------------------
// Пересылка сообщения
// --------------------------------------------
export async function forwardMessage(params: {
    messageUuid: string;
    targetChatUuids: string[];
    userUuid: string;
}) {
    const { messageUuid, targetChatUuids, userUuid } = params;

    const uniqueTargets = [...new Set(targetChatUuids)];

    if (uniqueTargets.length === 0) {
        throw new Error("Не выбрано ни одного чата");
    }

    if (uniqueTargets.length > 20) {
        throw new Error("Можно переслать сообщение максимум в 20 чатов");
    }

    // S3 не участвует в транзакции Prisma.
    // Сохраняем ключи копий, чтобы удалить их при ошибке БД.
    const copiedObjectKeys: string[] = [];

    try {
        return await prisma.$transaction(async (tx) => {
            const original = await tx.chat_messages.findUnique({
                where: {
                    uuid: messageUuid,
                },
                include: {
                    attachments: {
                        include: {
                            file: true,
                        },
                    },
                },
            });

            if (!original || original.deleted_at) {
                throw new Error("Сообщение не найдено");
            }

            // Проверяем доступ к исходному сообщению.
            const sourceMember = await tx.chat_members.findUnique({
                where: {
                    chat_uuid_user_uuid: {
                        chat_uuid: original.chat_uuid,
                        user_uuid: userUuid,
                    },
                },
                select: {
                    id: true,
                },
            });

            if (!sourceMember) {
                throw new Error("Нет доступа к исходному сообщению");
            }

            // Проверяем доступ ко всем целевым чатам.
            const targetMembers = await tx.chat_members.findMany({
                where: {
                    user_uuid: userUuid,
                    chat_uuid: {
                        in: uniqueTargets,
                    },
                },
                select: {
                    chat_uuid: true,
                },
            });

            const allowedTargets = new Set(
                targetMembers.map((member) => member.chat_uuid),
            );

            const created: string[] = [];

            for (const chatUuid of uniqueTargets) {
                if (!allowedTargets.has(chatUuid)) {
                    continue;
                }

                const now = new Date();

                const newAttachmentData: Array<{
                    uuid: string;
                    file_id: number;
                    created_at: Date;
                }> = [];

                // Копируем каждый файл в пространство целевого чата.
                for (const attachment of original.attachments) {
                    const sourceFile = attachment.file;

                    const sourcePrefix = `/private-files/chat/${original.chat_uuid}/`;

                    if (
                        sourceFile.provider !== "s3" ||
                        sourceFile.folder_path !==
                            `chat/${original.chat_uuid}` ||
                        !sourceFile.url.startsWith(sourcePrefix)
                    ) {
                        throw new Error(
                            "Исходное вложение не принадлежит исходному чату",
                        );
                    }

                    const sourceKey = sourceFile.url.slice(
                        "/private-files/".length,
                    );

                    if (
                        !sourceKey ||
                        sourceKey.includes("..") ||
                        sourceKey.startsWith("/")
                    ) {
                        throw new Error("Некорректный путь исходного файла");
                    }

                    const safeName = sourceFile.name
                        .normalize("NFKC")
                        .replace(/[^\p{L}\p{N}._-]+/gu, "_")
                        .replace(/^\.+/, "")
                        .slice(0, 180);

                    if (!safeName) {
                        throw new Error("Некорректное имя исходного файла");
                    }

                    const targetKey = `chat/${chatUuid}/${randomUUID()}-${safeName}`;

                    // Физически копируем объект в целевой чат.
                    const targetUrl = await copyPrivateS3Object({
                        sourceKey,
                        targetKey,
                    });

                    // Регистрируем копию для последующей очистки,
                    // если транзакция БД завершится ошибкой.
                    copiedObjectKeys.push(targetKey);

                    // Создаём отдельную запись файла.
                    const copiedFile = await tx.files.create({
                        data: {
                            uuid: randomUUID(),
                            name: sourceFile.name,
                            url: targetUrl,
                            mime: sourceFile.mime,
                            size: sourceFile.size,
                            ext: sourceFile.ext,
                            provider: "s3",
                            folder_path: `chat/${chatUuid}`,
                            created_at: now,
                            updated_at: now,
                        },
                        select: {
                            id: true,
                        },
                    });

                    newAttachmentData.push({
                        uuid: randomUUID(),
                        file_id: copiedFile.id,
                        created_at: now,
                    });
                }

                // Создаём пересланное сообщение.
                const msg = await tx.chat_messages.create({
                    data: {
                        uuid: randomUUID(),
                        chat_uuid: chatUuid,
                        user_uuid: userUuid,
                        kind: original.kind,
                        content: original.content,

                        forwarded_from_message_uuid: original.uuid,
                        forwarded_from_chat_uuid: original.chat_uuid,
                        forwarded_from_user_uuid: original.user_uuid,

                        created_at: now,

                        attachments: newAttachmentData.length
                            ? {
                                  create: newAttachmentData,
                              }
                            : undefined,
                    },
                    select: {
                        uuid: true,
                    },
                });

                // Обновляем последнее сообщение чата.
                await tx.chats.update({
                    where: {
                        uuid: chatUuid,
                    },
                    data: {
                        last_message_at: now,
                        updated_at: now,
                    },
                });

                // Увеличиваем счётчик непрочитанных сообщений.
                await tx.chat_members.updateMany({
                    where: {
                        chat_uuid: chatUuid,
                        user_uuid: {
                            not: userUuid,
                        },
                    },
                    data: {
                        unread_count: {
                            increment: 1,
                        },
                    },
                });

                // Отправитель уже прочитал своё сообщение.
                await tx.chat_members.update({
                    where: {
                        chat_uuid_user_uuid: {
                            chat_uuid: chatUuid,
                            user_uuid: userUuid,
                        },
                    },
                    data: {
                        last_read_at: now,
                        unread_count: 0,
                    },
                });

                created.push(msg.uuid);
            }

            return {
                forwarded: created.length,
                messageUuids: created,
            };
        });
    } catch (error) {
        // Prisma откатила транзакцию.
        // Удаляем созданные копии из S3.
        const cleanupResults = await Promise.allSettled(
            copiedObjectKeys.map((key) => deletePrivateS3Object(key)),
        );

        cleanupResults.forEach((result, index) => {
            if (result.status === "rejected") {
                console.error(
                    "[chat forward] Failed to cleanup copied S3 object:",
                    {
                        key: copiedObjectKeys[index],
                        error: result.reason,
                    },
                );
            }
        });

        throw error;
    }
}

// --------------------------------------------
// Отметить чат прочитанным
// --------------------------------------------
export async function markChatAsRead(chatUuid: string, userUuid: string) {
    const now = new Date();

    return prisma.$transaction(async (tx) => {
        const membership = await tx.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: userUuid,
                },
            },
        });

        if (!membership) {
            throw new Error("Вы больше не участник этого чата");
        }

        await tx.chat_members.update({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: userUuid,
                },
            },
            data: { last_read_at: now, unread_count: 0 },
        });

        const unread = await tx.chat_messages.findMany({
            where: {
                chat_uuid: chatUuid,
                user_uuid: { not: userUuid },
                deleted_at: null,
                read_receipts: { none: { user_uuid: userUuid } },
            },
            select: { uuid: true },
        });

        if (unread.length > 0) {
            await tx.chat_read_receipts.createMany({
                data: unread.map((m) => ({
                    message_uuid: m.uuid,
                    user_uuid: userUuid,
                    read_at: now,
                })),
                skipDuplicates: true,
            });
        }

        return { markedCount: unread.length };
    });
}

// --------------------------------------------
// Отметить чат непрочитанным
// --------------------------------------------
export async function markChatAsUnread(chatUuid: string, userUuid: string) {
    const membership = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: userUuid },
        },
    });

    if (!membership) throw new Error("Нет доступа");

    return serialize(
        await prisma.chat_members.update({
            where: { id: membership.id },
            data: { unread_count: Math.max(membership.unread_count, 1) },
        }),
    );
}

// --------------------------------------------
// Проверка прав на управление участником
// --------------------------------------------
type ActorRole = ChatMemberRole;

function canManageMember(
    actor: ActorRole,
    target: ActorRole,
): { allowed: boolean; reason?: string } {
    if (actor === "member") {
        return { allowed: false, reason: "Недостаточно прав" };
    }

    if (target === "owner") {
        return { allowed: false, reason: "Нельзя изменять владельца чата" };
    }

    if (actor === "admin" && target === "admin") {
        return {
            allowed: false,
            reason: "Админ не может управлять другими админами",
        };
    }

    return { allowed: true };
}

function canPinForEveryone(
    chatKind: ChatKind,
    memberRole: ChatMemberRole,
): { allowed: boolean; reason?: string } {
    if (chatKind === "saved") {
        return {
            allowed: false,
            reason: "В Saved Messages закрепление недоступно",
        };
    }

    if (chatKind === "direct" || chatKind === "ticket") {
        return { allowed: true };
    }

    if (memberRole === "owner" || memberRole === "admin") {
        return { allowed: true };
    }

    return {
        allowed: false,
        reason: "Закреплять для всех может только владелец или админ",
    };
}

// --------------------------------------------
// Участники
// --------------------------------------------
export async function addChatMember(
    chatUuid: string,
    userUuid: string,
    byUuid: string,
    options: { showHistory?: boolean } = {},
) {
    const { showHistory = true } = options;

    const by = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: byUuid },
        },
    });

    if (!by || (by.role !== "owner" && by.role !== "admin")) {
        throw new Error("Только owner или admin может добавлять участников");
    }

    const now = new Date();

    const member = await prisma.chat_members.create({
        data: {
            uuid: randomUUID(),
            chat_uuid: chatUuid,
            user_uuid: userUuid,
            role: "member",
            joined_at: now,
            history_visible_from: showHistory ? null : now,
        },
    });

    const [actor, target] = await Promise.all([
        prisma.users.findUnique({
            where: { uuid: byUuid },
            select: { full_name: true, username: true },
        }),
        prisma.users.findUnique({
            where: { uuid: userUuid },
            select: { full_name: true, username: true },
        }),
    ]);

    const actorName = actor?.full_name ?? actor?.username ?? "Кто-то";
    const targetName = target?.full_name ?? target?.username ?? "пользователя";

    const systemMessage = await createSystemMessage({
        chatUuid,
        actorUuid: byUuid,
        content: `${actorName} добавил(а) ${targetName}`,
    });

    return { member: serialize(member), systemMessage };
}

export async function removeChatMember(
    chatUuid: string,
    targetUuid: string,
    byUuid: string,
) {
    const [by, target] = await Promise.all([
        prisma.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: byUuid },
            },
        }),
        prisma.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: targetUuid,
                },
            },
        }),
    ]);

    if (!by) throw new Error("Вы не участник этого чата");
    if (!target) throw new Error("Пользователь не найден в чате");

    if (targetUuid === byUuid) {
        throw new Error("Чтобы выйти из чата, используйте «Покинуть чат»");
    }

    const check = canManageMember(
        by.role as ActorRole,
        target.role as ActorRole,
    );

    if (!check.allowed) {
        throw new Error(check.reason ?? "Недостаточно прав");
    }

    const [actor, targetUser] = await Promise.all([
        prisma.users.findUnique({
            where: { uuid: byUuid },
            select: { full_name: true, username: true },
        }),
        prisma.users.findUnique({
            where: { uuid: targetUuid },
            select: { full_name: true, username: true },
        }),
    ]);

    const actorName = actor?.full_name ?? actor?.username ?? "Кто-то";
    const targetName =
        targetUser?.full_name ?? targetUser?.username ?? "пользователя";

    await prisma.chat_members.delete({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: targetUuid },
        },
    });

    const systemMessage = await createSystemMessage({
        chatUuid,
        actorUuid: byUuid,
        content: `${actorName} удалил(а) ${targetName}`,
    });

    return { removed: true, systemMessage };
}

// --------------------------------------------
// Реакции
// --------------------------------------------
export async function toggleReaction(
    messageUuid: string,
    userUuid: string,
    emoji: string,
) {
    const existing = await prisma.chat_reactions.findUnique({
        where: {
            message_uuid_user_uuid_emoji: {
                message_uuid: messageUuid,
                user_uuid: userUuid,
                emoji,
            },
        },
    });

    if (existing) {
        await prisma.chat_reactions.delete({ where: { id: existing.id } });
        return { action: "removed" as const };
    }

    await prisma.chat_reactions.create({
        data: {
            message_uuid: messageUuid,
            user_uuid: userUuid,
            emoji,
            created_at: new Date(),
        },
    });

    return { action: "added" as const };
}

// --------------------------------------------
// Поиск пользователей для добавления в чат
// --------------------------------------------
export async function searchUsersForChat(
    query: string,
    excludeUuids: string[] = [],
    limit = 20,
) {
    const q = query.trim();

    if (q.length < 2) return [];

    return prisma.users.findMany({
        where: {
            AND: [
                { blocked: false },
                { is_active: true },
                { uuid: { notIn: excludeUuids } },
                {
                    OR: [
                        { username: { contains: q } },
                        { full_name: { contains: q } },
                        { email: { contains: q } },
                    ],
                },
            ],
        },
        select: {
            uuid: true,
            username: true,
            full_name: true,
            email: true,
            avatar_url: true,
            avatar: { select: { url: true } },
        },
        take: limit,
        orderBy: { full_name: "asc" },
    });
}

// --------------------------------------------
// Saved Messages — чат с самим собой
// --------------------------------------------
export async function getOrCreateSavedChat(userUuid: string) {
    const directKey = `saved:${userUuid}`;

    const existing = await prisma.chats.findUnique({
        where: { direct_key: directKey },
    });

    if (existing) return serialize(existing);

    return prisma.$transaction(async (tx) => {
        const chat = await tx.chats.create({
            data: {
                uuid: randomUUID(),
                kind: "saved",
                direct_key: directKey,
                name: "Saved Messages",
                created_by_uuid: userUuid,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });

        await tx.chat_members.create({
            data: {
                uuid: randomUUID(),
                chat_uuid: chat.uuid,
                user_uuid: userUuid,
                role: "owner",
            },
        });

        return serialize(chat);
    });
}

// --------------------------------------------
// Обновление чата (название, описание, аватар)
// --------------------------------------------
export async function updateChat(params: {
    chatUuid: string;
    byUuid: string;
    name?: string | null;
    description?: string | null;
    avatar_url?: string | null;
}) {
    const { chatUuid, byUuid, name, description, avatar_url } = params;

    const by = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: byUuid },
        },
    });

    if (!by || (by.role !== "owner" && by.role !== "admin")) {
        throw new Error("Нет прав на редактирование чата");
    }

    const chat = await prisma.chats.findUnique({
        where: { uuid: chatUuid },
        select: { kind: true },
    });

    if (!chat || chat.kind === "direct" || chat.kind === "saved") {
        throw new Error("Этот чат нельзя редактировать");
    }

    return serialize(
        await prisma.chats.update({
            where: { uuid: chatUuid },
            data: {
                ...(name !== undefined ? { name: name?.trim() || null } : {}),
                ...(description !== undefined
                    ? { description: description?.trim() || null }
                    : {}),
                ...(avatar_url !== undefined ? { avatar_url } : {}),
                updated_at: new Date(),
            },
        }),
    );
}

// --------------------------------------------
// Удаление чата (только владелец)
// --------------------------------------------
export async function deleteChat(
    chatUuid: string,
    userUuid: string,
    scope?: "self" | "everyone",
) {
    const membership = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: userUuid },
        },
    });

    if (!membership) throw new Error("Нет доступа");

    const chat = await prisma.chats.findUnique({
        where: { uuid: chatUuid },
        select: { kind: true },
    });

    if (!chat) throw new Error("Чат не найден");

    const isGroup =
        chat.kind === "group" ||
        chat.kind === "channel" ||
        chat.kind === "private_channel";

    const canDeleteForEveryone = isGroup && membership.role === "owner";

    let effectiveScope: "self" | "everyone";

    if (scope === "everyone") {
        if (!canDeleteForEveryone) {
            throw new Error("Удалить для всех может только владелец");
        }

        effectiveScope = "everyone";
    } else if (scope === "self") {
        effectiveScope = "self";
    } else {
        effectiveScope = canDeleteForEveryone ? "everyone" : "self";
    }

    if (effectiveScope === "everyone") {
        await prisma.chats.delete({ where: { uuid: chatUuid } });
        return { deleted: true, scope: "everyone" as const };
    }

    await prisma.chat_members.update({
        where: { id: membership.id },
        data: { hidden_at: new Date() },
    });

    return { deleted: true, scope: "self" as const };
}

// --------------------------------------------
// Mute / Pin (у текущего пользователя)
// --------------------------------------------
export async function toggleMuteChat(chatUuid: string, userUuid: string) {
    const membership = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: userUuid },
        },
    });

    if (!membership) throw new Error("Нет доступа");

    return serialize(
        await prisma.chat_members.update({
            where: { id: membership.id },
            data: { is_muted: !membership.is_muted },
        }),
    );
}

export async function togglePinChat(chatUuid: string, userUuid: string) {
    const membership = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: userUuid },
        },
    });

    if (!membership) throw new Error("Нет доступа");

    return serialize(
        await prisma.chat_members.update({
            where: { id: membership.id },
            data: { is_pinned: !membership.is_pinned },
        }),
    );
}

// --------------------------------------------
// Смена роли участника (только владелец)
// --------------------------------------------
export async function changeMemberRole(params: {
    chatUuid: string;
    targetUuid: string;
    byUuid: string;
    role: Exclude<ChatMemberRole, "owner">;
}) {
    const { chatUuid, targetUuid, byUuid, role } = params;

    const [by, target] = await Promise.all([
        prisma.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: { chat_uuid: chatUuid, user_uuid: byUuid },
            },
        }),
        prisma.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: targetUuid,
                },
            },
        }),
    ]);

    if (!by) throw new Error("Вы не участник этого чата");
    if (!target) throw new Error("Пользователь не найден в чате");

    if (targetUuid === byUuid) {
        throw new Error("Нельзя изменить свою роль");
    }

    if ((role as string) === "owner") {
        throw new Error(
            "Передача владения возможна только через отдельную операцию",
        );
    }

    const check = canManageMember(
        by.role as ActorRole,
        target.role as ActorRole,
    );

    if (!check.allowed) {
        throw new Error(check.reason ?? "Недостаточно прав");
    }

    if (by.role === "admin" && target.role === "admin" && role === "member") {
        throw new Error("Админ не может снять другого админа");
    }

    return serialize(
        await prisma.chat_members.update({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: targetUuid,
                },
            },
            data: { role },
        }),
    );
}

// --------------------------------------------
// Передача владения (только текущий владелец)
// --------------------------------------------
export async function transferOwnership(params: {
    chatUuid: string;
    fromUuid: string;
    toUuid: string;
}) {
    const { chatUuid, fromUuid, toUuid } = params;

    if (fromUuid === toUuid) {
        throw new Error("Нельзя передать владение самому себе");
    }

    return prisma.$transaction(async (tx) => {
        const [from, to] = await Promise.all([
            tx.chat_members.findUnique({
                where: {
                    chat_uuid_user_uuid: {
                        chat_uuid: chatUuid,
                        user_uuid: fromUuid,
                    },
                },
            }),
            tx.chat_members.findUnique({
                where: {
                    chat_uuid_user_uuid: {
                        chat_uuid: chatUuid,
                        user_uuid: toUuid,
                    },
                },
            }),
        ]);

        if (!from) throw new Error("Вы не участник этого чата");
        if (!to) throw new Error("Новый владелец не является участником чата");

        if (from.role !== "owner") {
            throw new Error("Передать владение может только текущий владелец");
        }

        await tx.chat_members.update({
            where: { id: from.id },
            data: { role: "admin" },
        });

        await tx.chat_members.update({
            where: { id: to.id },
            data: { role: "owner" },
        });

        return {
            fromUuid,
            toUuid,
            newOwner: {
                uuid: to.uuid,
                user_uuid: to.user_uuid,
                role: "owner" as const,
            },
        };
    });
}

// --------------------------------------------
// Тип строки сообщения
// --------------------------------------------
type MessageRow = {
    uuid: string;
    chat_uuid: string;
    kind: string;
    content: string;
    reply_to_uuid: string | null;
    edited_at: Date | null;
    deleted_at: Date | null;
    created_at: Date | null;
    forwarded_from_message_uuid: string | null;
    forwarded_from_chat_uuid: string | null;
    forwarded_from_user_uuid: string | null;
    user: {
        uuid: string;
        full_name: string | null;
        username: string | null;
        avatar_url: string | null;
        avatar?: { url: string } | null;
    } | null;
    attachments: Array<{
        uuid: string;
        file: {
            id: number;
            uuid: string;
            name: string;
            url: string;
            mime: string | null;
            size: number | null;
        };
    }>;
    reactions: Array<{ emoji: string; user_uuid: string }>;
    read_receipts: Array<{ user_uuid: string; read_at: Date | null }>;
};

function mapRowToChatMessage(row: MessageRow): ChatMessageItem {
    return {
        uuid: row.uuid,
        chat_uuid: row.chat_uuid,
        kind: row.kind as MessageKind,
        content: row.content,
        reply_to_uuid: row.reply_to_uuid,
        edited_at: row.edited_at,
        deleted_at: row.deleted_at,
        created_at: row.created_at,

        user: row.user
            ? {
                  uuid: row.user.uuid,
                  full_name: row.user.full_name,
                  username: row.user.username,
                  avatar_url:
                      row.user.avatar_url ?? row.user.avatar?.url ?? null,
              }
            : null,

        attachments: row.attachments.map((a) => ({
            uuid: a.uuid,
            file: a.file,
        })),

        reactions: row.reactions,
        read_receipts: row.read_receipts,

        forwarded_from_message_uuid: row.forwarded_from_message_uuid,
        forwarded_from_chat_uuid: row.forwarded_from_chat_uuid,
        forwarded_from_user_uuid: row.forwarded_from_user_uuid,
    };
}

// --------------------------------------------
// Получить сообщение по UUID с проверкой доступа
// --------------------------------------------
export async function getMessageByUuid(
    chatUuid: string,
    messageUuid: string,
    userUuid: string,
): Promise<ChatMessageItem | null> {
    const membership = await assertChatMember(chatUuid, userUuid);

    const message = await prisma.chat_messages.findFirst({
        where: {
            uuid: messageUuid,
            chat_uuid: chatUuid,
            deleted_at: null,
            deletions: {
                none: {
                    user_uuid: userUuid,
                },
            },
            ...(membership.history_visible_from
                ? {
                      created_at: {
                          gte: membership.history_visible_from,
                      },
                  }
                : {}),
        },
        include: {
            user: {
                select: {
                    uuid: true,
                    full_name: true,
                    username: true,
                    avatar_url: true,
                    avatar: {
                        select: {
                            url: true,
                        },
                    },
                },
            },
            attachments: {
                include: {
                    file: {
                        select: {
                            id: true,
                            uuid: true,
                            name: true,
                            url: true,
                            mime: true,
                            size: true,
                        },
                    },
                },
            },
            reactions: {
                select: {
                    emoji: true,
                    user_uuid: true,
                },
            },
            read_receipts: {
                select: {
                    user_uuid: true,
                    read_at: true,
                },
            },
        },
    });

    if (!message) return null;

    return mapRowToChatMessage(message);
}

// --------------------------------------------
// Закрепление сообщения
// --------------------------------------------
export async function pinMessage(params: {
    messageUuid: string;
    userUuid: string;
    scope: PinnedMessageScope;
}): Promise<PinnedMessageItem> {
    const { messageUuid, userUuid, scope } = params;

    const message = await prisma.chat_messages.findUnique({
        where: { uuid: messageUuid },
        include: {
            user: {
                select: {
                    uuid: true,
                    full_name: true,
                    username: true,
                    avatar_url: true,
                    avatar: { select: { url: true } },
                },
            },
            attachments: {
                include: {
                    file: {
                        select: {
                            id: true,
                            uuid: true,
                            name: true,
                            url: true,
                            mime: true,
                            size: true,
                        },
                    },
                },
            },
            reactions: { select: { emoji: true, user_uuid: true } },
            read_receipts: { select: { user_uuid: true, read_at: true } },
        },
    });

    if (!message) {
        throw new Error("Сообщение не найдено");
    }

    if (message.deleted_at) {
        throw new Error("Нельзя закрепить удалённое сообщение");
    }

    const member = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: {
                chat_uuid: message.chat_uuid,
                user_uuid: userUuid,
            },
        },
        include: {
            chat: {
                select: { kind: true },
            },
        },
    });

    if (!member) {
        throw new Error("Нет доступа к чату");
    }

    if (scope === "everyone") {
        const check = canPinForEveryone(
            member.chat.kind as ChatKind,
            member.role as ChatMemberRole,
        );

        if (!check.allowed) {
            throw new Error(check.reason ?? "Недостаточно прав");
        }
    }

    let pinnedAt: Date | null;
    let pinnedBy: {
        uuid: string;
        full_name: string | null;
        username: string | null;
    } | null = null;

    if (scope === "everyone") {
        const pin = await prisma.chat_pinned_messages.upsert({
            where: {
                chat_uuid_message_uuid: {
                    chat_uuid: message.chat_uuid,
                    message_uuid: messageUuid,
                },
            },
            create: {
                chat_uuid: message.chat_uuid,
                message_uuid: messageUuid,
                pinned_by_uuid: userUuid,
                created_at: new Date(),
            },
            // Повторное закрепление не меняет автора и дату.
            update: {},
            include: {
                pinned_by: {
                    select: {
                        uuid: true,
                        full_name: true,
                        username: true,
                    },
                },
            },
        });

        pinnedAt = pin.created_at;
        pinnedBy = pin.pinned_by;
    } else {
        const pin = await prisma.user_pinned_messages.upsert({
            where: {
                chat_uuid_message_uuid_user_uuid: {
                    chat_uuid: message.chat_uuid,
                    message_uuid: messageUuid,
                    user_uuid: userUuid,
                },
            },
            create: {
                chat_uuid: message.chat_uuid,
                message_uuid: messageUuid,
                user_uuid: userUuid,
                created_at: new Date(),
            },
            // Персональное закрепление тоже идемпотентно.
            update: {},
        });

        pinnedAt = pin.created_at;
    }

    return {
        uuid: message.uuid,
        scope,
        message: mapRowToChatMessage(message),
        pinned_by: pinnedBy,
        pinned_at: pinnedAt,
    };
}

export async function unpinMessage(params: {
    messageUuid: string;
    userUuid: string;
    scope: PinnedMessageScope;
}): Promise<{ chatUuid: string; scope: PinnedMessageScope }> {
    const { messageUuid, userUuid, scope } = params;

    const message = await prisma.chat_messages.findUnique({
        where: { uuid: messageUuid },
        select: { chat_uuid: true },
    });

    if (!message) {
        throw new Error("Сообщение не найдено");
    }

    const member = await prisma.chat_members.findUnique({
        where: {
            chat_uuid_user_uuid: {
                chat_uuid: message.chat_uuid,
                user_uuid: userUuid,
            },
        },
        include: {
            chat: {
                select: { kind: true },
            },
        },
    });

    if (!member) {
        throw new Error("Нет доступа к чату");
    }

    if (scope === "everyone") {
        const check = canPinForEveryone(
            member.chat.kind as ChatKind,
            member.role as ChatMemberRole,
        );

        if (!check.allowed) {
            throw new Error(check.reason ?? "Недостаточно прав");
        }

        await prisma.chat_pinned_messages.deleteMany({
            where: {
                chat_uuid: message.chat_uuid,
                message_uuid: messageUuid,
            },
        });
    } else {
        await prisma.user_pinned_messages.deleteMany({
            where: {
                chat_uuid: message.chat_uuid,
                message_uuid: messageUuid,
                user_uuid: userUuid,
            },
        });
    }

    return {
        chatUuid: message.chat_uuid,
        scope,
    };
}

export async function listPinnedMessages(
    chatUuid: string,
    userUuid: string,
): Promise<PinnedMessageItem[]> {
    await assertChatMember(chatUuid, userUuid);

    const includeMessage = {
        user: {
            select: {
                uuid: true,
                full_name: true,
                username: true,
                avatar_url: true,
                avatar: { select: { url: true } },
            },
        },
        attachments: {
            include: {
                file: {
                    select: {
                        id: true,
                        uuid: true,
                        name: true,
                        url: true,
                        mime: true,
                        size: true,
                    },
                },
            },
        },
        reactions: {
            select: {
                emoji: true,
                user_uuid: true,
            },
        },
        read_receipts: {
            select: {
                user_uuid: true,
                read_at: true,
            },
        },
    } as const;

    const [globalPins, personalPins] = await Promise.all([
        prisma.chat_pinned_messages.findMany({
            where: {
                chat_uuid: chatUuid,
                message: {
                    is: {
                        deleted_at: null,
                    },
                },
            },
            orderBy: {
                created_at: "desc",
            },
            include: {
                pinned_by: {
                    select: {
                        uuid: true,
                        full_name: true,
                        username: true,
                    },
                },
                message: {
                    include: includeMessage,
                },
            },
        }),

        prisma.user_pinned_messages.findMany({
            where: {
                chat_uuid: chatUuid,
                user_uuid: userUuid,
                message: {
                    is: {
                        deleted_at: null,
                    },
                },
            },
            orderBy: {
                created_at: "desc",
            },
            include: {
                message: {
                    include: includeMessage,
                },
            },
        }),
    ]);

    const global: PinnedMessageItem[] = globalPins.map((pin) => ({
        // UUID всегда соответствует сообщению, а не записи закрепления.
        uuid: pin.message.uuid,
        scope: "everyone",
        message: mapRowToChatMessage(pin.message),
        pinned_by: pin.pinned_by,
        pinned_at: pin.created_at,
    }));

    const personal: PinnedMessageItem[] = personalPins.map((pin) => ({
        uuid: pin.message.uuid,
        scope: "self",
        message: mapRowToChatMessage(pin.message),
        pinned_by: null,
        pinned_at: pin.created_at,
    }));

    return [...global, ...personal];
}

// --------------------------------------------
// Системное сообщение
// --------------------------------------------
export async function createSystemMessage(params: {
    chatUuid: string;
    actorUuid: string;
    content: string;
}) {
    const { chatUuid, actorUuid, content } = params;
    const now = new Date();

    const message = await prisma.chat_messages.create({
        data: {
            uuid: randomUUID(),
            chat_uuid: chatUuid,
            user_uuid: actorUuid,
            kind: "system",
            content,
            created_at: now,
        },
        include: {
            user: {
                select: {
                    uuid: true,
                    full_name: true,
                    username: true,
                    avatar_url: true,
                },
            },
        },
    });

    await prisma.chats.update({
        where: { uuid: chatUuid },
        data: { last_message_at: now, updated_at: now },
    });

    return {
        uuid: message.uuid,
        chat_uuid: message.chat_uuid,
        kind: message.kind as MessageKind,
        content: message.content,
        reply_to_uuid: null,
        edited_at: null,
        deleted_at: null,
        created_at: message.created_at,
        user: message.user,
        attachments: [],
        reactions: [],
        read_receipts: [],
        forwarded_from_message_uuid: null,
        forwarded_from_chat_uuid: null,
        forwarded_from_user_uuid: null,
    };
}

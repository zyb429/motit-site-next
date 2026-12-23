import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    buildAudienceConditions,
    getAudiencesForRole,
} from "@/lib/announcement-audience";

export const dynamic = "force-dynamic";

type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue };

function toPlainJson(value: unknown): JsonValue {
    if (typeof value === "bigint") {
        return value.toString();
    }

    if (value instanceof Date) {
        return value.toISOString();
    }

    if (Array.isArray(value)) {
        return value.map(toPlainJson);
    }

    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.entries(value as Record<string, unknown>).map(
                ([key, item]) => [key, toPlainJson(item)],
            ),
        );
    }

    return value as JsonValue;
}

function parseResumeId(value: string | null) {
    if (!value) {
        return {
            chatCursor: null as bigint | null,
            announcementCursor: null as number | null,
        };
    }

    // Новый формат: chatId:announcementId
    // Старый формат: chatId
    const match = /^(\d+)(?::(\d+))?$/.exec(value);

    if (!match) {
        return {
            chatCursor: null,
            announcementCursor: null,
        };
    }

    return {
        chatCursor: BigInt(match[1]),
        announcementCursor: match[2] ? Number(match[2]) : null,
    };
}

export async function GET(req: Request) {
    const user = await getCurrentUser();

    if (!user?.uuid) {
        return new Response("Unauthorized", { status: 401 });
    }

    const userUuid = user.uuid;

    const resumeId =
        req.headers.get("last-event-id") ??
        new URL(req.url).searchParams.get("since");

    const initialCursors = parseResumeId(resumeId);

    const audienceConditions = buildAudienceConditions(
        getAudiencesForRole(user.role),
    );

    const announcementWhere = {
        is_active: true,
        OR: audienceConditions,
    };

    const encoder = new TextEncoder();

    let isClosed = false;
    let interval: ReturnType<typeof setInterval> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const stream = new ReadableStream({
        start(controller) {
            let chatCursor = initialCursors.chatCursor;
            let announcementCursor = initialCursors.announcementCursor;

            let lastMessageId = "0";
            let isFirstLoad = true;
            let isLoading = false;

            const close = () => {
                if (isClosed) return;

                isClosed = true;

                if (interval) {
                    clearInterval(interval);
                    interval = undefined;
                }

                if (timeout) {
                    clearTimeout(timeout);
                    timeout = undefined;
                }

                try {
                    controller.close();
                } catch {
                    // Контроллер уже закрыт
                }
            };

            const send = (event: string, data: unknown, id?: string) => {
                if (isClosed) return;

                try {
                    controller.enqueue(
                        encoder.encode(
                            `${id ? `id: ${id}\n` : ""}event: ${event}\ndata: ${JSON.stringify(toPlainJson(data))}\n\n`,
                        ),
                    );
                } catch {
                    close();
                }
            };

            const load = async () => {
                if (isClosed) return;

                const allMemberships = await prisma.chat_members.findMany({
                    where: {
                        user_uuid: userUuid,
                        hidden_at: null,
                    },
                    select: {
                        chat_uuid: true,
                        last_read_at: true,
                        is_muted: true,
                    },
                });

                const memberships = allMemberships.filter(
                    (item) => !item.is_muted,
                );

                const chatUuids = memberships.map((item) => item.chat_uuid);

                const unreadFilters = memberships.map((membership) => ({
                    chat_uuid: membership.chat_uuid,
                    ...(membership.last_read_at
                        ? {
                              created_at: {
                                  gt: membership.last_read_at,
                              },
                          }
                        : {}),
                }));

                const unreadMessages =
                    chatUuids.length === 0
                        ? []
                        : await prisma.chat_messages.findMany({
                              where: {
                                  chat_uuid: {
                                      in: chatUuids,
                                  },
                                  user_uuid: {
                                      not: userUuid,
                                  },
                                  deleted_at: null,
                                  OR: unreadFilters,
                                  read_receipts: {
                                      none: {
                                          user_uuid: userUuid,
                                      },
                                  },
                              },
                              orderBy: {
                                  created_at: "desc",
                              },
                              include: {
                                  chat: {
                                      select: {
                                          uuid: true,
                                          name: true,
                                          kind: true,
                                      },
                                  },
                                  user: {
                                      select: {
                                          uuid: true,
                                          username: true,
                                          full_name: true,
                                          avatar_url: true,
                                      },
                                  },
                              },
                              take: 30,
                          });

                // Последние активные объявления для списка уведомлений.
                const announcements = await prisma.announcements.findMany({
                    where: announcementWhere,
                    orderBy: {
                        created_at: "desc",
                    },
                    include: {
                        created_by: {
                            select: {
                                username: true,
                                full_name: true,
                            },
                        },
                    },
                    take: 30,
                });

                if (isClosed) return;

                // При первом подключении фиксируем существующие объявления,
                // чтобы не уведомлять пользователя о старых публикациях.
                if (announcementCursor === null) {
                    announcementCursor = announcements[0]?.id ?? 0;
                }

                // Получаем все новые объявления после сохранённого курсора.
                // Отдельный запрос нужен, чтобы не терять объявления,
                // если их появилось больше 30 за время отключения.
                const newAnnouncements = await prisma.announcements.findMany({
                    where: {
                        AND: [
                            announcementWhere,
                            {
                                id: {
                                    gt: announcementCursor,
                                },
                            },
                        ],
                    },
                    orderBy: {
                        id: "asc",
                    },
                    include: {
                        created_by: {
                            select: {
                                username: true,
                                full_name: true,
                            },
                        },
                    },
                    take: 50,
                });

                if (isClosed) return;

                if (newAnnouncements.length > 0) {
                    announcementCursor =
                        newAnnouncements[newAnnouncements.length - 1].id;
                }

                const allChatUuids = allMemberships.map(
                    (item) => item.chat_uuid,
                );

                const notifiableChatUuids = new Set(chatUuids);

                // При первом подключении фиксируем последнее сообщение,
                // чтобы не показывать старые сообщения как новые.
                if (chatCursor === null) {
                    const latest =
                        allChatUuids.length === 0
                            ? null
                            : await prisma.chat_messages.findFirst({
                                  where: {
                                      chat_uuid: {
                                          in: allChatUuids,
                                      },
                                  },
                                  orderBy: {
                                      id: "desc",
                                  },
                                  select: {
                                      id: true,
                                  },
                              });

                    chatCursor = latest?.id ?? BigInt(0);
                }

                const freshMessages =
                    allChatUuids.length === 0
                        ? []
                        : await prisma.chat_messages.findMany({
                              where: {
                                  chat_uuid: {
                                      in: allChatUuids,
                                  },
                                  id: {
                                      gt: chatCursor,
                                  },
                              },
                              orderBy: {
                                  id: "asc",
                              },
                              include: {
                                  chat: {
                                      select: {
                                          uuid: true,
                                          name: true,
                                          kind: true,
                                      },
                                  },
                                  user: {
                                      select: {
                                          uuid: true,
                                          username: true,
                                          full_name: true,
                                          avatar_url: true,
                                      },
                                  },
                              },
                              take: 50,
                          });

                if (isClosed) return;

                if (freshMessages.length > 0) {
                    const lastId = freshMessages[freshMessages.length - 1].id;

                    if (lastId > chatCursor) {
                        chatCursor = lastId;
                    }
                }

                const newMessages = freshMessages.filter(
                    (item) =>
                        notifiableChatUuids.has(item.chat_uuid) &&
                        item.user_uuid !== userUuid &&
                        !item.deleted_at &&
                        item.kind !== "system",
                );

                const newestMessageId =
                    unreadMessages[0]?.id?.toString() ?? "0";

                const shouldSend =
                    isFirstLoad ||
                    newAnnouncements.length > 0 ||
                    newMessages.length > 0 ||
                    newestMessageId !== lastMessageId;

                lastMessageId = newestMessageId;
                isFirstLoad = false;

                if (!shouldSend) return;

                // Два независимых курсора в одном SSE ID.
                const eventId = `${chatCursor}:${announcementCursor}`;

                send(
                    "notifications",
                    {
                        announcements,
                        messages: unreadMessages,
                        newAnnouncements,
                        newMessages,
                    },
                    eventId,
                );
            };

            const run = async () => {
                if (isLoading || isClosed) return;

                isLoading = true;

                try {
                    await load();
                } catch (error) {
                    console.error("[notifications stream] load error:", error);
                } finally {
                    isLoading = false;
                }
            };

            void run();

            interval = setInterval(() => {
                void run();
            }, 3000);

            // SSE живёт 5 минут, затем браузер переподключается.
            timeout = setTimeout(close, 5 * 60 * 1000);
        },

        cancel() {
            isClosed = true;

            if (interval) {
                clearInterval(interval);
                interval = undefined;
            }

            if (timeout) {
                clearTimeout(timeout);
                timeout = undefined;
            }
        },
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
        },
    });
}

// src/app/api/chat/messages/[uuid]/forward/route.ts

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { forwardMessage } from "@/lib/db/chat";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";

const schema = z.object({
    targetChatUuids: z.array(z.uuid()).min(1).max(20),
});

/**
 * Преобразует BigInt в строки для безопасной JSON-сериализации.
 * Остальные значения сохраняют исходные типы.
 */
function serializeBigInt<T>(value: T): T {
    return JSON.parse(
        JSON.stringify(value, (_key, item) =>
            typeof item === "bigint" ? item.toString() : item,
        ),
    ) as T;
}

export async function POST(
    req: Request,
    { params }: { params: Promise<{ uuid: string }> },
) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }

    const { uuid } = await params;

    let body: unknown;

    try {
        body = await req.json();
    } catch {
        return NextResponse.json(
            { error: "Некорректный JSON" },
            { status: 400 },
        );
    }

    const parsed = schema.safeParse(body);

    if (!parsed.success) {
        return NextResponse.json(
            {
                error: "Неверные данные",
                details: parsed.error.flatten(),
            },
            { status: 400 },
        );
    }

    try {
        const result = await forwardMessage({
            messageUuid: uuid,
            targetChatUuids: [...new Set(parsed.data.targetChatUuids)],
            userUuid: user.uuid,
        });

        if (result.messageUuids.length === 0) {
            return NextResponse.json(
                {
                    error: "Не удалось переслать сообщение: нет доступа к целевым чатам",
                },
                { status: 403 },
            );
        }

        const createdMessages = await prisma.chat_messages.findMany({
            where: {
                uuid: {
                    in: result.messageUuids,
                },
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
                attachments: {
                    include: {
                        file: true,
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

        const publishResults = await Promise.allSettled(
            createdMessages.map((message) => {
                const serializedMessage = serializeBigInt(message);

                return redis.publish(
                    `chat:${message.chat_uuid}:messages`,
                    JSON.stringify(serializedMessage),
                );
            }),
        );

        const failedPublishes = publishResults.filter(
            (result) => result.status === "rejected",
        );

        if (failedPublishes.length > 0) {
            console.error(
                "[chat:forward] Не удалось отправить часть Redis-событий:",
                failedPublishes,
            );
        }

        return NextResponse.json({
            data: serializeBigInt(result),
        });
    } catch (err) {
        console.error("[chat:forward] Ошибка пересылки:", err);

        const msg = err instanceof Error ? err.message : "Ошибка пересылки";

        return NextResponse.json({ error: msg }, { status: 400 });
    }
}

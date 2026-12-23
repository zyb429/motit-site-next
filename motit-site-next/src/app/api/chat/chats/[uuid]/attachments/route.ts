import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendMessage } from "@/lib/db/chat";
import { s3, S3_PRIVATE_BUCKET, uploadToPrivateS3 } from "@/lib/s3";
import { redis } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_FILES = 10;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_TOTAL_SIZE = 50 * 1024 * 1024;
const MAX_CONTENT_LENGTH = 10_000;

type RouteContext = {
    params: Promise<{
        uuid: string;
    }>;
};

type UploadedFile = {
    key: string;
    fileId?: number;
};

function errorResponse(message: string, status: number) {
    return NextResponse.json(
        { error: message },
        {
            status,
            headers: {
                "Cache-Control": "private, no-store",
            },
        },
    );
}

function sanitizeFileName(name: string): string {
    return name
        .normalize("NFKC")
        .replace(/[^\p{L}\p{N}._-]+/gu, "_")
        .replace(/^\.+/, "")
        .slice(0, 180);
}

async function cleanupUploadedFiles(uploadedFiles: UploadedFile[]) {
    if (uploadedFiles.length === 0) return;

    // Удаляем записи файлов из БД.
    const fileIds = uploadedFiles
        .map((file) => file.fileId)
        .filter((id): id is number => id !== undefined);

    if (fileIds.length > 0) {
        try {
            await prisma.files.deleteMany({
                where: {
                    id: {
                        in: fileIds,
                    },
                },
            });
        } catch (error) {
            console.error(
                "[chat attachments] Failed to delete file records:",
                error,
            );
        }
    }

    // Удаляем объекты из приватного S3-бакета.
    const results = await Promise.allSettled(
        uploadedFiles.map(({ key }) =>
            s3.send(
                new DeleteObjectCommand({
                    Bucket: S3_PRIVATE_BUCKET,
                    Key: key,
                }),
            ),
        ),
    );

    results.forEach((result) => {
        if (result.status === "rejected") {
            console.error(
                "[chat attachments] Failed to delete S3 object:",
                result.reason,
            );
        }
    });
}

export async function POST(req: NextRequest, { params }: RouteContext) {
    const uploadedFiles: UploadedFile[] = [];
    let messageCreated = false;

    try {
        // 1. Авторизация.
        const user = await getCurrentUser();

        if (!user) {
            return errorResponse("Unauthorized", 401);
        }

        // 2. Проверка UUID чата.
        const { uuid: chatUuid } = await params;

        if (!UUID_REGEX.test(chatUuid)) {
            return errorResponse("Некорректный UUID чата", 400);
        }

        // 3. Проверка членства пользователя в чате.
        const membership = await prisma.chat_members.findUnique({
            where: {
                chat_uuid_user_uuid: {
                    chat_uuid: chatUuid,
                    user_uuid: user.uuid,
                },
            },
            select: {
                id: true,
            },
        });

        if (!membership) {
            return errorResponse("Нет доступа к чату", 403);
        }

        // 4. Читаем форму.
        const form = await req.formData();

        const rawFiles = form.getAll("files");

        if (rawFiles.some((value) => !(value instanceof File))) {
            return errorResponse("Некорректный формат вложения", 400);
        }

        const files = rawFiles as File[];

        const contentValue = form.get("content");

        const content =
            typeof contentValue === "string" ? contentValue.trim() : "";

        const replyValue = form.get("replyToUuid");

        const replyToUuid =
            typeof replyValue === "string" && replyValue.trim()
                ? replyValue.trim()
                : undefined;

        if (!content && files.length === 0) {
            return errorResponse("Пустое сообщение", 400);
        }

        if (content.length > MAX_CONTENT_LENGTH) {
            return errorResponse("Сообщение слишком длинное", 400);
        }

        // 5. Проверка количества файлов.
        if (files.length > MAX_FILES) {
            return errorResponse(
                `Можно загрузить не более ${MAX_FILES} файлов`,
                400,
            );
        }

        // 6. Проверка размеров файлов.
        if (files.some((file) => file.size <= 0)) {
            return errorResponse("Нельзя загрузить пустой файл", 400);
        }

        if (files.some((file) => file.size > MAX_FILE_SIZE)) {
            return errorResponse(
                "Размер одного файла не должен превышать 20 МБ",
                400,
            );
        }

        const totalSize = files.reduce((total, file) => total + file.size, 0);

        if (totalSize > MAX_TOTAL_SIZE) {
            return errorResponse(
                "Общий размер файлов не должен превышать 50 МБ",
                400,
            );
        }

        // 7. Проверка сообщения, на которое отвечаем.
        if (replyToUuid) {
            if (!UUID_REGEX.test(replyToUuid)) {
                return errorResponse("Некорректный replyToUuid", 400);
            }

            const replyMessage = await prisma.chat_messages.findFirst({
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
                return errorResponse("Сообщение для ответа не найдено", 404);
            }
        }

        // 8. Загружаем файлы в приватный S3-бакет.
        const fileIds: number[] = [];

        for (const file of files) {
            const safeName = sanitizeFileName(file.name);

            if (!safeName) {
                throw new Error("Некорректное имя файла");
            }

            const key = `chat/${chatUuid}/${randomUUID()}-${safeName}`;

            const buffer = Buffer.from(await file.arrayBuffer());

            const mime = file.type || "application/octet-stream";

            const url = await uploadToPrivateS3({
                key,
                body: buffer,
                contentType: mime,
            });

            // Сразу регистрируем S3-объект для очистки.
            // Это важно, если создание записи в БД завершится ошибкой.
            const uploadedFile: UploadedFile = { key };
            uploadedFiles.push(uploadedFile);

            const created = await prisma.files.create({
                data: {
                    uuid: randomUUID(),
                    name: file.name,
                    url,
                    mime,
                    size: file.size,
                    ext: safeName.includes(".")
                        ? safeName.split(".").pop()?.toLowerCase() || null
                        : null,
                    provider: "s3",
                    folder_path: `chat/${chatUuid}`,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
                select: {
                    id: true,
                },
            });

            uploadedFile.fileId = created.id;
            fileIds.push(created.id);
        }

        // 9. Создаём сообщение.
        const message = await sendMessage({
            chatUuid,
            userUuid: user.uuid,
            content,
            kind: files.length > 0 ? "file" : "text",
            replyToUuid,
            attachmentFileIds: fileIds.length > 0 ? fileIds : undefined,
        });

        messageCreated = true;

        // 10. Уведомляем Socket.IO через Redis.
        // Ошибка Redis не должна приводить к повторной отправке
        // уже созданного сообщения со стороны клиента.
        try {
            await redis.publish(
                `chat:${chatUuid}:messages`,
                JSON.stringify(message),
            );
        } catch (error) {
            console.error("[chat attachments] Redis publish failed:", error);
        }

        return NextResponse.json(
            {
                data: [message],
            },
            {
                headers: {
                    "Cache-Control": "private, no-store",
                },
            },
        );
    } catch (error) {
        console.error("[chat attachments] POST failed:", error);

        // Если сообщение ещё не создано,
        // удаляем загруженные файлы и записи БД.
        if (!messageCreated) {
            await cleanupUploadedFiles(uploadedFiles);
        }

        return errorResponse("Не удалось загрузить вложения", 500);
    }
}

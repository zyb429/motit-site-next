
// src/app/private-files/[...path]/route.ts

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { s3, S3_PRIVATE_BUCKET } from "@/lib/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const INLINE_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
]);

const MAX_PRIVATE_FILE_SIZE = 100 * 1024 * 1024;

type RouteContext = {
    params: Promise<{
        path: string[];
    }>;
};

function errorResponse(message: string, status: number) {
    return NextResponse.json(
        { error: message },
        {
            status,
            headers: {
                "Cache-Control": "private, no-store, max-age=0",
                Pragma: "no-cache",
                "X-Content-Type-Options": "nosniff",
            },
        },
    );
}

function isSafePath(path: unknown): path is string[] {
    if (!Array.isArray(path) || path.length !== 3) {
        return false;
    }

    return path.every(
        (part) =>
            typeof part === "string" &&
            part.length > 0 &&
            part.length <= 255 &&
            part !== "." &&
            part !== ".." &&
            /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(part),
    );
}

function isMissingObject(error: unknown): boolean {
    if (typeof error !== "object" || error === null) {
        return false;
    }

    const candidate = error as {
        name?: string;
        $metadata?: {
            httpStatusCode?: number;
        };
    };

    return (
        candidate.name === "NoSuchKey" ||
        candidate.name === "NotFound" ||
        candidate.$metadata?.httpStatusCode === 404
    );
}

function sanitizeFileName(value: string): string {
    const cleaned = value
        .replace(/[\u0000-\u001f\u007f]/g, "_")
        .replace(/[\\/]/g, "_")
        .replace(/[";]/g, "_")
        .trim()
        .slice(0, 180);

    return cleaned || "download";
}

function encodeRFC5987(value: string): string {
    return encodeURIComponent(value).replace(
        /['()*]/g,
        (char) =>
            `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
}

export async function GET(
    _request: Request,
    { params }: RouteContext,
) {
    let bodyStream: ReadableStream<Uint8Array> | null = null;

    try {
        // 1. Авторизация.
        const user = await getCurrentUser();

        if (!user) {
            return errorResponse("Unauthorized", 401);
        }

        // 2. Проверка структуры URL.
        const { path } = await params;

        if (!isSafePath(path)) {
            return errorResponse("Invalid file path", 400);
        }

        const [folder, chatUuid, objectName] = path;

        if (
            folder !== "chat" ||
            !UUID_REGEX.test(chatUuid)
        ) {
            return errorResponse("Invalid file path", 400);
        }

        const key = `${folder}/${chatUuid}/${objectName}`;
        const expectedUrl = `/private-files/${key}`;

        // 3. Проверяем членство пользователя в чате.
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
            return errorResponse("Access denied", 403);
        }

        // 4. Проверяем, что файл зарегистрирован в БД
        // именно как приватный объект этого чата.
        const file = await prisma.files.findFirst({
            where: {
                url: expectedUrl,
                folder_path: `chat/${chatUuid}`,
                provider: "s3",
            },
            select: {
                id: true,
                name: true,
                mime: true,
                size: true,
            },
        });

        if (!file) {
            return errorResponse("File not found", 404);
        }

        const expectedSize = file.size;

        if (
            expectedSize === null ||
            !Number.isSafeInteger(expectedSize) ||
            expectedSize <= 0 ||
            expectedSize > MAX_PRIVATE_FILE_SIZE
        ) {
            return errorResponse("Invalid file metadata", 400);
        }

        // 5. Получаем объект только из приватного бакета.
        const object = await s3.send(
            new GetObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: key,
            }),
        );

        if (!object.Body) {
            return errorResponse("File not found", 404);
        }

        bodyStream = object.Body.transformToWebStream();

        // 6. Проверяем Content-Length, если S3 его вернул.
        if (object.ContentLength != null) {
            if (
                !Number.isSafeInteger(object.ContentLength) ||
                object.ContentLength < 0 ||
                object.ContentLength > MAX_PRIVATE_FILE_SIZE
            ) {
                await bodyStream.cancel().catch(() => undefined);
                return errorResponse("File too large", 413);
            }

            if (object.ContentLength !== expectedSize) {
                await bodyStream.cancel().catch(() => undefined);
                return errorResponse("File metadata mismatch", 409);
            }
        }

        // 7. Ограничиваем фактически передаваемый поток.
        // Это работает и в случае, если S3 не вернул Content-Length.
        let transferredBytes = 0;

        const limitedStream = bodyStream.pipeThrough(
            new TransformStream<Uint8Array, Uint8Array>({
                transform(chunk, controller) {
                    transferredBytes += chunk.byteLength;

                    if (
                        transferredBytes > MAX_PRIVATE_FILE_SIZE ||
                        transferredBytes > expectedSize
                    ) {
                        controller.error(
                            new Error("Private file size limit exceeded"),
                        );
                        return;
                    }

                    controller.enqueue(chunk);
                },

                flush(controller) {
                    if (transferredBytes !== expectedSize) {
                        controller.error(
                            new Error("Private file size mismatch"),
                        );
                    }
                },
            }),
        );

        // 8. MIME определяется по записи БД, но inline разрешён
        // только для ограниченного набора растровых изображений.
        const rawMime = (
            file.mime ||
            object.ContentType ||
            "application/octet-stream"
        )
            .split(";")[0]
            .trim()
            .toLowerCase();

        const isInline = INLINE_MIME_TYPES.has(rawMime);

        const contentType = isInline
            ? rawMime
            : "application/octet-stream";

        // 9. Безопасное имя файла.
        const fileName = sanitizeFileName(file.name);

        const headers = new Headers({
            "Content-Type": contentType,
            "Content-Disposition":
                `${isInline ? "inline" : "attachment"}; ` +
                `filename="download"; ` +
                `filename*=UTF-8''${encodeRFC5987(fileName)}`,
            "Content-Length": String(expectedSize),
            "Cache-Control": "private, no-store, max-age=0",
            Pragma: "no-cache",
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "same-origin",
        });

        if (object.ETag) {
            headers.set("ETag", object.ETag);
        }

        return new Response(limitedStream, {
            status: 200,
            headers,
        });
    } catch (error) {
        if (bodyStream) {
            await bodyStream.cancel().catch(() => undefined);
        }

        if (isMissingObject(error)) {
            return errorResponse("File not found", 404);
        }

        console.error("[private-files] GET failed:", error);

        return errorResponse("Internal server error", 500);
    }
}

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
                "Cache-Control": "private, no-store",
            },
        },
    );
}

function isSafePath(path: string[]): boolean {
    if (!Array.isArray(path) || path.length < 3 || path.length > 20) {
        return false;
    }

    return path.every(
        (part) =>
            typeof part === "string" &&
            part.length > 0 &&
            part !== "." &&
            part !== ".." &&
            !part.includes("/") &&
            !part.includes("\\") &&
            !part.includes("\0"),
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

export async function GET(_request: Request, { params }: RouteContext) {
    try {
        // 1. Авторизация.
        const user = await getCurrentUser();

        if (!user) {
            return errorResponse("Unauthorized", 401);
        }

        // 2. Проверка пути.
        const { path } = await params;

        if (!isSafePath(path)) {
            return errorResponse("Invalid file path", 400);
        }

        if (path[0] !== "chat") {
            return errorResponse("Access denied", 403);
        }

        const chatUuid = path[1];

        if (!UUID_REGEX.test(chatUuid)) {
            return errorResponse("Invalid chat UUID", 400);
        }

        const key = path.join("/");
        const expectedUrl = `/private-files/${key}`;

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
            return errorResponse("Access denied", 403);
        }

        // 4. Проверка, что файл зарегистрирован в БД
        // именно как приватное вложение этого чата.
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

        // 5. Получение объекта из приватного бакета.
        const object = await s3.send(
            new GetObjectCommand({
                Bucket: S3_PRIVATE_BUCKET,
                Key: key,
            }),
        );

        if (!object.Body) {
            return errorResponse("File not found", 404);
        }

        // 6. Определяем безопасный MIME-тип.
        const contentType = (
            file.mime ||
            object.ContentType ||
            "application/octet-stream"
        )
            .split(";")[0]
            .trim()
            .toLowerCase();

        // Только растровые изображения разрешаем показывать inline.
        // SVG, HTML и остальные типы скачиваются как вложения.
        const disposition = INLINE_MIME_TYPES.has(contentType)
            ? "inline"
            : "attachment";

        const safeFileName = file.name.replace(/[\r\n"]/g, "_");

        const headers = new Headers({
            "Content-Type": contentType,
            "Content-Disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(safeFileName)}`,
            "Cache-Control": "private, no-store, max-age=0",
            Pragma: "no-cache",
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "same-origin",
        });

        const contentLength = object.ContentLength ?? file.size;

        if (contentLength != null) {
            headers.set("Content-Length", String(contentLength));
        }

        if (object.ETag) {
            headers.set("ETag", object.ETag);
        }

        return new Response(object.Body.transformToWebStream(), {
            status: 200,
            headers,
        });
    } catch (error) {
        if (isMissingObject(error)) {
            return errorResponse("File not found", 404);
        }

        console.error("[private-files] GET failed:", error);

        return errorResponse("Internal server error", 500);
    }
}

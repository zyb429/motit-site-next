
// src/app/api/upload/route.ts

import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
    uploadToS3,
    uploadToPrivateS3,
    describeS3Error,
} from "@/lib/s3";
import { getAllowedMime } from "@/lib/settings";
import { sanitizeSvg } from "@/lib/security/sanitize-svg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SIZE = 100 * 1024 * 1024;
const MAX_FILES = 5;

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EXT_MIME_MAP: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    bmp: "image/bmp",
    ico: "image/x-icon",

    txt: "text/plain",
    md: "text/markdown",
    markdown: "text/markdown",
    csv: "text/csv",
    log: "text/plain",
    html: "text/html",
    css: "text/css",
    xml: "application/xml",
    yaml: "application/x-yaml",
    yml: "application/x-yaml",
    json: "application/json",
    js: "application/javascript",
    mjs: "application/javascript",
    cjs: "application/javascript",
    ts: "application/typescript",
    tsx: "application/typescript",

    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",

    zip: "application/zip",
    rar: "application/x-rar-compressed",
    gz: "application/gzip",
    "7z": "application/x-7z-compressed",

    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
    avi: "video/x-msvideo",
    mkv: "video/x-matroska",
    m4v: "video/x-m4v",
    ogv: "video/ogg",

    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    m4a: "audio/mp4",
    aac: "audio/aac",
};

type PreparedFile = {
    file: File;
    extension: string;
    mime: string;
};

function jsonError(message: string, status: number) {
    return NextResponse.json(
        { error: message },
        {
            status,
            headers: {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
            },
        },
    );
}

function getExtension(name: string): string {
    const index = name.lastIndexOf(".");

    if (index <= 0 || index === name.length - 1) {
        return "";
    }

    return name.slice(index + 1).toLowerCase();
}

/**
 * Проверяет папку, не исправляя и не вырезая из неё символы.
 * Некорректные значения отклоняются, а не превращаются
 * в потенциально другой путь.
 */
function parseFolder(value: FormDataEntryValue | null): {
    folder: string;
    chatUuid: string | null;
} | null {
    if (value === null || value === "") {
        return {
            folder: "",
            chatUuid: null,
        };
    }

    if (typeof value !== "string") {
        return null;
    }

    const folder = value.trim();

    if (
        folder.length === 0 ||
        folder.length > 180 ||
        folder.startsWith("/") ||
        folder.endsWith("\\") ||
        folder.includes("\\")
    ) {
        return null;
    }

    const segments = folder.split("/");

    if (
        segments.some(
            (segment) =>
                !segment ||
                segment === "." ||
                segment === ".." ||
                segment.length > 64 ||
                !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(segment),
        )
    ) {
        return null;
    }

    // Папка chat зарезервирована только для приватных вложений.
    if (segments[0].toLowerCase() === "chat") {
        if (
            segments.length !== 2 ||
            segments[0] !== "chat" ||
            !UUID_REGEX.test(segments[1])
        ) {
            return null;
        }

        return {
            folder: `chat/${segments[1]}`,
            chatUuid: segments[1],
        };
    }

    return {
        folder,
        chatUuid: null,
    };
}

function hasPngSignature(buffer: Buffer): boolean {
    return (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(
            Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        )
    );
}

function hasJpegSignature(buffer: Buffer): boolean {
    return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
    );
}

function hasGifSignature(buffer: Buffer): boolean {
    const signature = buffer.subarray(0, 6).toString("ascii");

    return signature === "GIF87a" || signature === "GIF89a";
}

function hasWebpSignature(buffer: Buffer): boolean {
    return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
}

function hasPdfSignature(buffer: Buffer): boolean {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

function validateFileSignature(
    buffer: Buffer,
    mime: string,
): boolean {
    switch (mime) {
        case "image/png":
            return hasPngSignature(buffer);

        case "image/jpeg":
            return hasJpegSignature(buffer);

        case "image/gif":
            return hasGifSignature(buffer);

        case "image/webp":
            return hasWebpSignature(buffer);

        case "application/pdf":
            return hasPdfSignature(buffer);

        default:
            // Для остальных типов требуется отдельная проверка
            // сигнатуры или безопасная обработка при выдаче.
            return true;
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return jsonError("Не авторизован", 401);
        }

        // Проверяем Content-Length до разбора multipart,
        // если заголовок передан клиентом.
        const contentLengthHeader = request.headers.get("content-length");

        if (contentLengthHeader !== null) {
            const contentLength = Number(contentLengthHeader);

            const maxRequestSize =
                MAX_SIZE * MAX_FILES + 1024 * 1024;

            if (
                !Number.isSafeInteger(contentLength) ||
                contentLength < 0 ||
                contentLength > maxRequestSize
            ) {
                return jsonError("Слишком большой запрос", 413);
            }
        }

        const formData = await request.formData();
        const files = formData.getAll("files");

        if (files.length === 0) {
            return jsonError("Файлы не найдены", 400);
        }

        if (files.length > MAX_FILES) {
            return jsonError(
                `Не больше ${MAX_FILES} файлов за раз`,
                400,
            );
        }

        if (!files.every((item): item is File => item instanceof File)) {
            return jsonError("Некорректный формат загрузки", 400);
        }

        const folderResult = parseFolder(formData.get("folder"));

        if (!folderResult) {
            return jsonError("Некорректная папка загрузки", 400);
        }

        const { folder, chatUuid } = folderResult;

        // Приватная папка чата доступна только его участникам.
        if (chatUuid) {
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
                return jsonError(
                    "Нет доступа к этому чату",
                    403,
                );
            }
        }

        const allowedMime = new Set(await getAllowedMime());

        // Сначала проверяем метаданные всех файлов.
        // Это позволяет не начинать загрузку, если один из файлов
        // заведомо имеет запрещённый размер или тип.
        const preparedFiles: PreparedFile[] = [];

        for (const file of files) {
            if (file.size <= 0 || file.size > MAX_SIZE) {
                return jsonError(
                    `Недопустимый размер файла: ${file.name}`,
                    400,
                );
            }

            const extension = getExtension(file.name);
            const mime = EXT_MIME_MAP[extension];

            if (!mime || !allowedMime.has(mime)) {
                return jsonError(
                    `Недопустимый тип файла: ${file.name}`,
                    400,
                );
            }

            preparedFiles.push({
                file,
                extension,
                mime,
            });
        }

        const created: {
            id: number;
            documentId: string | null;
            name: string;
            url: string;
            mime: string | null;
            size: number | null;
        }[] = [];

        for (const item of preparedFiles) {
            const { file, extension, mime } = item;

            let buffer: Buffer<ArrayBufferLike> = Buffer.from(
                await file.arrayBuffer(),
            );

            // Повторная проверка размера после чтения.
            if (buffer.length <= 0 || buffer.length > MAX_SIZE) {
                return jsonError(
                    `Недопустимый размер файла: ${file.name}`,
                    400,
                );
            }

            if (mime === "image/svg+xml") {
                try {
                    // SVG не запрещаем: пропускаем через санитайзер.
                    buffer = sanitizeSvg(buffer);
                } catch {
                    return jsonError(
                        `SVG-файл ${file.name} не прошёл проверку безопасности`,
                        400,
                    );
                }

                if (
                    !Buffer.isBuffer(buffer) ||
                    buffer.length === 0 ||
                    buffer.length > MAX_SIZE
                ) {
                    return jsonError(
                        `Некорректный SVG-файл: ${file.name}`,
                        400,
                    );
                }
            } else if (!validateFileSignature(buffer, mime)) {
                return jsonError(
                    `Содержимое файла ${file.name} не соответствует его расширению`,
                    400,
                );
            }

            const key = folder
                ? `${folder}/${randomUUID()}.${extension}`
                : `uploads/${randomUUID()}.${extension}`;

            // Вложения чатов отправляем только в приватный бакет.
            // Все остальные файлы — в публичный.
            const url = chatUuid
                ? await uploadToPrivateS3({
                      key,
                      body: buffer,
                      contentType: mime,
                  })
                : await uploadToS3({
                      key,
                      body: buffer,
                      contentType: mime,
                  });

            const record = await prisma.files.create({
                data: {
                    document_id: randomUUID(),
                    name: file.name,
                    mime,
                    size: buffer.length,
                    url,
                    provider: "s3",
                    folder_path: folder || null,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
            });

            created.push({
                id: record.id,
                documentId: record.document_id ?? null,
                name: record.name ?? "",
                url,
                mime: record.mime ?? null,
                size: record.size ?? null,
            });
        }

        return NextResponse.json(created, {
            status: 200,
            headers: {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (error) {
        const s3Info = describeS3Error(error);

        console.error("[api/upload] error:", {
            name: s3Info.name,
            message: s3Info.message,
            code: s3Info.code,
            s3: s3Info.httpStatusCode ? s3Info : undefined,
        });

        return jsonError("Внутренняя ошибка сервера", 500);
    }
}

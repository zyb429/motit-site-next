// src/lib/settings.ts
import { prisma } from "@/lib/prisma";

const ALLOWED_MIME_KEY = "upload.allowed_mime";

export const ALL_MIME_OPTIONS: {
    group: string;
    mime: string;
    label: string;
}[] = [
    { group: "Изображения", mime: "image/png", label: "PNG" },
    { group: "Изображения", mime: "image/jpeg", label: "JPEG" },
    { group: "Изображения", mime: "image/gif", label: "GIF" },
    { group: "Изображения", mime: "image/webp", label: "WebP" },
    { group: "Изображения", mime: "image/svg+xml", label: "SVG" },
    { group: "Изображения", mime: "image/bmp", label: "BMP" },
    { group: "Изображения", mime: "image/x-icon", label: "ICO (favicon)" },
    {
        group: "Изображения",
        mime: "image/vnd.microsoft.icon",
        label: "ICO (alt)",
    },

    { group: "Текст и код", mime: "text/plain", label: "TXT" },
    { group: "Текст и код", mime: "text/markdown", label: "Markdown" },
    { group: "Текст и код", mime: "text/csv", label: "CSV" },
    { group: "Текст и код", mime: "text/html", label: "HTML" },
    { group: "Текст и код", mime: "text/css", label: "CSS" },
    { group: "Текст и код", mime: "application/json", label: "JSON" },
    { group: "Текст и код", mime: "application/xml", label: "XML" },
    { group: "Текст и код", mime: "application/x-yaml", label: "YAML" },
    {
        group: "Текст и код",
        mime: "application/javascript",
        label: "JavaScript",
    },
    {
        group: "Текст и код",
        mime: "application/typescript",
        label: "TypeScript",
    },

    { group: "Документы", mime: "application/pdf", label: "PDF" },
    { group: "Документы", mime: "application/msword", label: "DOC" },
    {
        group: "Документы",
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        label: "DOCX",
    },
    { group: "Документы", mime: "application/vnd.ms-excel", label: "XLS" },
    {
        group: "Документы",
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        label: "XLSX",
    },
    { group: "Документы", mime: "application/vnd.ms-powerpoint", label: "PPT" },
    {
        group: "Документы",
        mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        label: "PPTX",
    },

    { group: "Архивы", mime: "application/zip", label: "ZIP" },
    { group: "Архивы", mime: "application/x-rar-compressed", label: "RAR" },
    { group: "Архивы", mime: "application/gzip", label: "GZ" },
    { group: "Архивы", mime: "application/x-7z-compressed", label: "7Z" },

    // --- ДОБАВЛЯЕМ ВИДЕО ---
    { group: "Видео", mime: "video/mp4", label: "MP4" },
    { group: "Видео", mime: "video/webm", label: "WebM" },
    { group: "Видео", mime: "video/quicktime", label: "MOV" },
    { group: "Видео", mime: "video/x-msvideo", label: "AVI" },
    { group: "Видео", mime: "video/x-matroska", label: "MKV" },

    // --- ДОБАВЛЯЕМ АУДИО (опционально) ---
    { group: "Аудио", mime: "audio/mpeg", label: "MP3" },
    { group: "Аудио", mime: "audio/wav", label: "WAV" },
    { group: "Аудио", mime: "audio/ogg", label: "OGG" },
];

export const DEFAULT_ALLOWED_MIME: string[] = [
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "image/svg+xml",
    "image/x-icon",
    "image/vnd.microsoft.icon",
    "application/pdf",
];

export async function getAllowedMime(): Promise<string[]> {
    const row = await prisma.globalSettings.findUnique({
        where: { key: ALLOWED_MIME_KEY },
    });
    if (!row?.value) return DEFAULT_ALLOWED_MIME;

    if (
        Array.isArray(row.value) &&
        row.value.every((v) => typeof v === "string")
    ) {
        return row.value as string[];
    }
    return DEFAULT_ALLOWED_MIME;
}

export async function setAllowedMime(mimeList: string[]): Promise<void> {
    await prisma.globalSettings.upsert({
        where: { key: ALLOWED_MIME_KEY },
        update: { value: mimeList },
        create: { key: ALLOWED_MIME_KEY, value: mimeList },
    });
}

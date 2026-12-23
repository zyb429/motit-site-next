"use client";

import { useRef, useState } from "react";
import { ImageIcon, Upload, Trash2 } from "lucide-react";
import type { CustomField } from "@puckeditor/core";

const MAX_SIZE = 5 * 1024 * 1024;

export type ImageUploadInputProps = {
    value: string | null | undefined;
    onChange: (value: string) => void;
    placeholder?: string;
    accept?: string;
    endpoint?: string;
};

// Общий компонент загрузки изображений для Puck-полей и админки.
// Логика взята из блока партнёров: загрузка, редактирование в rp-image-editor,
// повторное редактирование уже загруженного файла, удаление и ввод URL вручную.
export function ImageUploadInput({
    value,
    onChange,
    placeholder = "/images/logo.png или https://...",
    accept = "image/*",
    endpoint = "/api/upload",
}: ImageUploadInputProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const uploadFile = async (file: File | Blob) => {
        setUploading(true);
        setError(null);
        try {
            const fd = new FormData();
            const name =
                file instanceof File && file.name ? file.name : "image.png";
            fd.append("files", file, name);
            const res = await fetch(endpoint, { method: "POST", body: fd });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            const uploaded = Array.isArray(json) ? json[0] : json?.data?.[0];
            if (!uploaded?.url) throw new Error("Сервер не вернул URL");
            onChange(uploaded.url);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Не удалось загрузить");
        } finally {
            setUploading(false);
        }
    };

    const openEditor = async (file: File) => {
        const { openEditorModal } =
            await import("@rageshpikalmunde/rp-image-editor");
        const result = await openEditorModal({
            image: file,
            config: {
                exportFormat: "png",
                exportQuality: 0.92,
                maxUndoSteps: 30,
                language: "en",
            },
        });
        if (!result?.file) return;
        await uploadFile(result.file);
    };

    // Редактирование уже загруженного изображения: скачиваем его и открываем в редакторе
    const editExisting = async () => {
        if (!value || editing || uploading) return;
        try {
            setEditing(true);
            setError(null);
            const res = await fetch(value);
            if (!res.ok)
                throw new Error("Не удалось открыть файл для редактирования");
            const blob = await res.blob();
            if (blob.type === "image/svg+xml" || value.endsWith(".svg")) {
                setError("SVG редактируется кодом — загрузите новый файл");
                return;
            }
            const file = new File([blob], "image.png", {
                type: blob.type || "image/png",
            });
            await openEditor(file);
        } catch (err) {
            console.error("Image edit error:", err);
            setError(
                err instanceof Error
                    ? err.message
                    : "Ошибка открытия редактора",
            );
        } finally {
            setEditing(false);
        }
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            setError("Нужен файл изображения");
            e.target.value = "";
            return;
        }
        if (file.size > MAX_SIZE) {
            setError("Максимум 5 МБ");
            e.target.value = "";
            return;
        }
        e.target.value = "";

        // SVG загружаем как есть: редактор растеризует его и убьёт вектор
        if (file.type === "image/svg+xml") {
            await uploadFile(file);
            return;
        }

        try {
            setEditing(true);
            setError(null);
            await openEditor(file);
        } catch (err) {
            console.error("Image edit error:", err);
            setError(
                err instanceof Error
                    ? err.message
                    : "Ошибка открытия редактора",
            );
        } finally {
            setEditing(false);
        }
    };

    const busy = editing || uploading;

    return (
        <div className="space-y-2">
            <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                    {value ? (
                        <button
                            type="button"
                            onClick={editExisting}
                            disabled={busy}
                            title="Редактировать изображение"
                            className="block cursor-pointer disabled:opacity-50"
                        >
                            <img
                                src={value}
                                alt=""
                                className="h-16 w-16 rounded border bg-white object-contain p-1 hover:border-blue-500 transition-colors"
                            />
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => inputRef.current?.click()}
                            disabled={busy}
                            title="Загрузить изображение"
                            className="flex h-16 w-16 items-center justify-center rounded border bg-gray-50 text-gray-400 hover:border-blue-500 hover:text-blue-500 transition-colors disabled:opacity-50"
                        >
                            <ImageIcon size={24} />
                        </button>
                    )}
                </div>

                <div className="flex flex-col gap-1.5">
                    <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium hover:bg-gray-50 disabled:opacity-50"
                    >
                        <Upload size={12} />
                        {editing
                            ? "Редактор…"
                            : uploading
                              ? "Загрузка…"
                              : "Загрузить"}
                    </button>
                    {value && (
                        <button
                            type="button"
                            onClick={() => onChange("")}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 rounded border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                            <Trash2 size={12} />
                            Удалить
                        </button>
                    )}
                </div>
            </div>

            <input
                ref={inputRef}
                type="file"
                accept={accept}
                onChange={handleFileSelect}
                disabled={busy}
                className="hidden"
            />

            <input
                className="w-full rounded border p-2 text-sm"
                placeholder={placeholder}
                value={value || ""}
                onChange={(e) => onChange(e.target.value)}
            />

            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
}

export const imageUploadField: CustomField<string | null | undefined> = {
    type: "custom",
    label: "Изображение",
    render: ({ value, onChange }) => (
        <ImageUploadInput value={value} onChange={onChange} />
    ),
};

"use client";

import { useState } from "react";
import type { CustomField } from "@puckeditor/core";

export type CertificateFileValue =
    | {
          url: string;
          fileId?: number;
          name?: string;
      }
    | string
    | null;

function normalize(v: CertificateFileValue) {
    if (!v) return { url: "", fileId: undefined, name: undefined };
    if (typeof v === "string")
        return { url: v, fileId: undefined, name: undefined };
    return v;
}

const ALLOWED = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 20 * 1024 * 1024;

function FileInput({
    value,
    onChange,
    folder,
}: {
    value: CertificateFileValue;
    onChange: (v: CertificateFileValue) => void;
    folder: string;
}) {
    const current = normalize(value);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
        const input = e.target;
        const file = input.files?.[0];
        if (!file) return;

        if (!ALLOWED.includes(file.type)) {
            setError("Допустимы PDF, JPG, PNG, WEBP");
            input.value = "";
            return;
        }

        if (file.size > MAX_SIZE) {
            setError("Максимум 20 МБ");
            input.value = "";
            return;
        }

        setUploading(true);
        setError(null);

        try {
            const fd = new FormData();
            fd.append("files", file);
            fd.append("folder", folder);

            const res = await fetch("/api/upload", {
                method: "POST",
                body: fd,
            });

            if (!res.ok) {
                const err = (await res.json().catch(() => ({}))) as {
                    error?: string;
                };
                throw new Error(err.error ?? `HTTP ${res.status}`);
            }

            const data = await res.json();
            const uploaded = Array.isArray(data)
                ? data[0]
                : (data?.data?.[0] ?? data);

            if (!uploaded?.url) {
                throw new Error("Некорректный ответ загрузки: нет url");
            }

            onChange({
                url: uploaded.url,
                fileId: uploaded.id ?? uploaded.fileId,
                name: uploaded.name,
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Ошибка загрузки");
        } finally {
            setUploading(false);
            input.value = "";
        }
    }

    return (
        <div className="space-y-3 text-sm text-(--puck-color-grey-01, var(--foreground))">
            {current.url ? (
                <div className="flex items-center gap-3 min-w-0">
                    <a
                        href={current.url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline truncate max-w-[260px] text-(--puck-color-azure-04, var(--accent))"
                        title={current.url}
                    >
                        {current.name || current.url}
                    </a>

                    <button
                        type="button"
                        onClick={() => onChange(null)}
                        className="shrink-0 rounded-md px-2 py-1 text-red-500 hover:bg-red-500/10 transition-colors"
                    >
                        Удалить
                    </button>
                </div>
            ) : (
                <span className="text-(--puck-color-grey-05, var(--muted-foreground))">
                    Файл не загружен
                </span>
            )}

            <label
                className="
          flex items-center justify-between gap-4 w-full
          rounded-lg border-2 border-dashed
          border-(--puck-color-grey-08, var(--border))
          bg-(--puck-color-white, var(--bg-card))
          px-5 py-4 cursor-pointer
          hover:border-(--puck-color-azure-04, var(--accent))
          hover:bg-(--puck-color-grey-12, var(--bg-card))
          transition-colors
          has-[:disabled]:opacity-60
          has-[:disabled]:cursor-not-allowed
        "
            >
                <span className="text-(--puck-color-grey-04, var(--muted-foreground))">
                    {uploading
                        ? "Загрузка…"
                        : current.url
                          ? "Заменить файл (PDF, JPG, PNG, WEBP)"
                          : "Выберите файл (PDF, JPG, PNG, WEBP)"}
                </span>

                <span className="text-(--puck-color-azure-04, var(--accent)) font-medium whitespace-nowrap">
                    Обзор…
                </span>

                <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={handleFile}
                    className="sr-only"
                />
            </label>

            {error && (
                <p className="text-red-500 text-sm" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}

export function makeFileField(
    label: string,
    folder: string,
): CustomField<CertificateFileValue> {
    return {
        type: "custom",
        label,
        render: ({ value, onChange }) => (
            <FileInput
                value={value as CertificateFileValue}
                onChange={(v) => onChange(v)}
                folder={folder}
            />
        ),
    };
}

export const certificateFileField = makeFileField(
    "Файл сертификата (PDF или изображение)",
    "certificates",
);

export const policyFileField = makeFileField(
    "Файл политики (PDF или изображение)",
    "policies",
);

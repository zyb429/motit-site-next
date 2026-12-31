"use client";

import { useState } from "react";
import { ImageUploadInput } from "@/components/puck/ImageUploadField";

// Обёртка над общим компонентом загрузки изображений (логика из блока партнёров).
// hidden-input нужен, чтобы значение попадало в FormData серверного экшена.
export function ImageField({
    name,
    label,
    defaultValue,
    accept = "image/*",
    uploadEndpoint = "/api/upload",
}: {
    name: string;
    label: string;
    defaultValue?: string;
    accept?: string;
    uploadEndpoint?: string;
}) {
    const [value, setValue] = useState(defaultValue ?? "");

    return (
        <div className="space-y-2">
            <label className="block text-sm font-medium text-(--text-primary)">
                {label}
            </label>

            <ImageUploadInput
                value={value}
                onChange={setValue}
                accept={accept}
                endpoint={uploadEndpoint}
                placeholder="https://... или /files/..."
            />

            <input type="hidden" name={name} value={value} />
        </div>
    );
}

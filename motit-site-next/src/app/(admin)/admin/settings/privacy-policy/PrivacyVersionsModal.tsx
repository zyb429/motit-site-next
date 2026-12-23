// src/app/(admin)/admin/settings/privacy-policy/PrivacyVersionsModal.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { X, Loader2, RotateCcw, FileText } from "lucide-react";
import type { JSONContent } from "@tiptap/core";

type PrivacyMode = "page" | "document" | "file";

type PrivacyFile = { id: number; url: string; name: string };

type Version = {
    id: number;
    content: JSONContent | null;
    displayMode: PrivacyMode;
    fileId: number | null;
    fileName: string | null;
    fileExists?: boolean;
    created_at: string;
    created_by: {
        id: number;
        username: string | null;
        full_name: string | null;
    } | null;
};

const MODE_LABELS: Record<PrivacyMode, string> = {
    page: "Страница",
    document: "Документ",
    file: "Файл",
};

export function PrivacyVersionsModal({
    open,
    onClose,
    onRolledBack,
    currentMode,
}: {
    open: boolean;
    onClose: () => void;
    onRolledBack: (next: {
        content: JSONContent | null;
        displayMode: PrivacyMode;
        file: PrivacyFile | null;
    }) => void;
    currentMode: PrivacyMode;
}) {
    const [activeTab, setActiveTab] = useState<PrivacyMode>(currentMode);
    const [versions, setVersions] = useState<Version[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [rollingBackId, setRollingBackId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const requestIdRef = useRef(0);

    const load = useCallback(async (mode: PrivacyMode) => {
        const requestId = ++requestIdRef.current;

        if (requestId !== requestIdRef.current) return;

        setIsLoading(true);
        setError(null);

        try {
            const res = await fetch(
                `/api/admin/privacy-policy/versions?displayMode=${mode}`,
                { cache: "no-store" },
            );

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            const data = (await res.json()) as {
                versions: Version[];
            };

            if (requestId !== requestIdRef.current) return;

            setVersions(data.versions ?? []);
        } catch (e) {
            if (requestId !== requestIdRef.current) return;

            console.error(e);
            setError("Не удалось загрузить историю");
        } finally {
            if (requestId === requestIdRef.current) {
                setIsLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        if (!open) return;

        const timer = window.setTimeout(() => {
            void load(activeTab);
        }, 0);

        return () => {
            window.clearTimeout(timer);
            requestIdRef.current += 1;
        };
    }, [open, activeTab, load]);

    const handleTabChange = (mode: PrivacyMode) => {
        if (mode === activeTab) return;

        setActiveTab(mode);
        setVersions([]);
        setError(null);
    };

    const handleRollback = useCallback(
        async (v: Version) => {
            if (
                !confirm(
                    `Откатить к версии от ${new Date(v.created_at).toLocaleString("ru-RU")}? Текущая версия будет сохранена в историю.`,
                )
            ) {
                return;
            }

            setRollingBackId(v.id);

            try {
                const res = await fetch("/api/admin/privacy-policy/rollback", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ versionId: v.id }),
                });

                if (!res.ok) {
                    const body = await res.json().catch(() => ({}));
                    alert(`Ошибка: ${body.error ?? res.status}`);
                    return;
                }

                const data = (await res.json().catch(() => ({}))) as {
                    file?: {
                        id: number;
                        url: string;
                        name: string;
                    } | null;
                };

                let restoredFile: PrivacyFile | null = null;

                if (v.displayMode === "file" && v.fileId) {
                    if (
                        data.file &&
                        data.file.id === v.fileId &&
                        data.file.url
                    ) {
                        restoredFile = data.file;
                    } else {
                        restoredFile = {
                            id: v.fileId,
                            url: "",
                            name: v.fileName ?? "файл",
                        };
                    }
                }

                onRolledBack({
                    content: v.content,
                    displayMode: v.displayMode,
                    file: restoredFile,
                });

                onClose();
            } catch (e) {
                console.error(e);
                alert("Сеть недоступна");
            } finally {
                setRollingBackId(null);
            }
        },
        [onClose, onRolledBack],
    );

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4"
            onClick={onClose}
        >
            <div
                className="bg-(--bg-card) rounded-xl border border-(--border) w-full max-w-2xl max-h-[90vh] sm:max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between p-3 sm:p-4 border-b border-(--border)">
                    <h2 className="text-base sm:text-lg font-semibold text-(--text-primary)">
                        История версий
                    </h2>

                    <button
                        type="button"
                        onClick={onClose}
                        className="text-(--text-muted) hover:text-(--text-primary) p-1 rounded"
                        aria-label="Закрыть"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex gap-1 p-2 border-b border-(--border) bg-(--bg-secondary) overflow-x-auto">
                    {(Object.keys(MODE_LABELS) as PrivacyMode[]).map((m) => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => handleTabChange(m)}
                            className={`px-3 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap shrink-0 ${
                                activeTab === m
                                    ? "bg-(--accent) text-(--bg-primary)"
                                    : "text-(--text-secondary) hover:text-(--text-primary) hover:bg-(--bg-card)"
                            }`}
                        >
                            {MODE_LABELS[m]}
                        </button>
                    ))}
                </div>

                <div className="flex-1 overflow-y-auto p-3 sm:p-4">
                    {isLoading ? (
                        <div className="flex items-center justify-center py-8 text-(--text-muted)">
                            <Loader2 className="w-5 h-5 animate-spin mr-2" />
                            Загрузка...
                        </div>
                    ) : error ? (
                        <div className="text-center py-8 text-red-400 text-sm">
                            {error}

                            <button
                                type="button"
                                onClick={() => void load(activeTab)}
                                className="block mx-auto mt-3 px-3 py-1.5 text-xs rounded-md bg-(--accent) text-(--bg-primary)"
                            >
                                Повторить
                            </button>
                        </div>
                    ) : versions.length === 0 ? (
                        <div className="text-center py-8 text-(--text-muted) text-sm">
                            История для режима «{MODE_LABELS[activeTab]}» пуста
                        </div>
                    ) : (
                        <ul className="space-y-2">
                            {versions.map((v) => {
                                const isDeadFile =
                                    v.displayMode === "file" &&
                                    v.fileExists === false;

                                return (
                                    <li
                                        key={v.id}
                                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 p-3 rounded-lg border border-(--border) hover:border-(--border-hover) transition-colors"
                                    >
                                        <div className="min-w-0 flex items-start gap-2">
                                            {v.displayMode === "file" && (
                                                <FileText className="w-4 h-4 text-(--accent) shrink-0 mt-0.5" />
                                            )}

                                            <div className="min-w-0">
                                                <div className="text-sm text-(--text-primary) truncate">
                                                    {new Date(
                                                        v.created_at,
                                                    ).toLocaleString("ru-RU")}
                                                </div>

                                                <div className="text-xs text-(--text-muted) truncate">
                                                    {v.displayMode === "file"
                                                        ? (v.fileName ?? "файл")
                                                        : `Режим: ${MODE_LABELS[v.displayMode]}`}{" "}
                                                    · Автор:{" "}
                                                    {v.created_by?.full_name ||
                                                        v.created_by
                                                            ?.username ||
                                                        "—"}
                                                </div>

                                                {isDeadFile && (
                                                    <div className="text-xs text-red-400 mt-1">
                                                        Файл удалён — откат
                                                        недоступен
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleRollback(v)}
                                            disabled={
                                                rollingBackId === v.id ||
                                                isDeadFile
                                            }
                                            className="px-3 py-1.5 text-xs rounded-md bg-(--accent) text-(--bg-primary) hover:bg-(--accent-hover) transition-colors shrink-0 inline-flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto justify-center"
                                            title={
                                                isDeadFile
                                                    ? "Файл удалён"
                                                    : undefined
                                            }
                                        >
                                            {rollingBackId === v.id ? (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                            ) : (
                                                <RotateCcw className="w-3 h-3" />
                                            )}
                                            Откатить
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}

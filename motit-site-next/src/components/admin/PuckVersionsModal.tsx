// src/components/admin/PuckVersionsModal.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import type { Data } from "@puckeditor/core";
import { SitePuckRenderer } from "@/components/site/SitePuckRenderer";

type StorageKey = "puck_header" | "puck_footer" | "puck_home";

type Version = {
    id: number;
    created_at: string;
    created_by: {
        id: number;
        full_name: string | null;
        username: string | null;
    } | null;
};

type VersionDetail = Version & { data: Data };

const RENDER_KIND = {
    puck_home: "home",
    puck_header: "header",
    puck_footer: "footer",
} as const;

type Props = {
    storageKey: StorageKey;
    open: boolean;
    onClose: () => void;
    onRollback: () => void;
};

export function PuckVersionsModal({
    storageKey,
    open,
    onClose,
    onRollback,
}: Props) {
    const [versions, setVersions] = useState<Version[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [previewId, setPreviewId] = useState<number | null>(null);
    const [preview, setPreview] = useState<VersionDetail | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [rollingBackId, setRollingBackId] = useState<number | null>(null);

    const previewAbortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (!open) return;
        let alive = true;
        fetch(`/api/admin/puck/versions?key=${storageKey}`, {
            cache: "no-store",
        })
            .then((r) => {
                if (!r.ok) throw new Error(`HTTP ${r.status}`);
                return r.json();
            })
            .then((data: Version[]) => {
                if (!alive) return;
                setVersions(data);
                setLoading(false);
            })
            .catch((e) => {
                if (!alive) return;
                setError(e instanceof Error ? e.message : "Ошибка загрузки");
                setLoading(false);
            });
        return () => {
            alive = false;
        };
    }, [open, storageKey]);

    // отменяем незавершённый запрос превью при размонтировании
    useEffect(() => () => previewAbortRef.current?.abort(), []);

    const handleClose = () => {
        previewAbortRef.current?.abort();
        setPreviewId(null);
        setPreview(null);
        setPreviewLoading(false);
        setLoading(true);
        setError(null);
        onClose();
    };

    const togglePreview = async (id: number) => {
        if (previewId === id) {
            previewAbortRef.current?.abort();
            setPreviewId(null);
            setPreview(null);
            setPreviewLoading(false);
            return;
        }

        previewAbortRef.current?.abort();
        const controller = new AbortController();
        previewAbortRef.current = controller;

        setPreviewId(id);
        setPreview(null);
        setPreviewLoading(true);

        try {
            const res = await fetch(
                `/api/admin/puck/versions/${id}?key=${storageKey}`,
                { signal: controller.signal, cache: "no-store" },
            );
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = (await res.json()) as VersionDetail;
            if (!controller.signal.aborted) setPreview(data);
        } catch (e) {
            if ((e as { name?: string }).name === "AbortError") return;
            setError(
                e instanceof Error ? e.message : "Не удалось загрузить превью",
            );
        } finally {
            if (!controller.signal.aborted) setPreviewLoading(false);
        }
    };

    const rollback = async (id: number) => {
        if (
            !confirm(
                "Откатить к этой версии? Текущее опубликованное состояние будет сохранено в истории, и его можно будет восстановить.",
            )
        )
            return;

        setRollingBackId(id);
        try {
            const res = await fetch(
                `/api/admin/puck/versions/${id}/rollback?key=${storageKey}`,
                { method: "POST" },
            );
            if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                alert(`Ошибка отката: ${body.error ?? res.status}`);
                return;
            }
            onRollback();
            handleClose();
        } catch (e) {
            console.error(e);
            alert("Сеть недоступна");
        } finally {
            setRollingBackId(null);
        }
    };

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
            onClick={handleClose}
        >
            <div
                className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-(--puck-color-border) bg-(--puck-color-surface) text-(--puck-color-text)"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between border-b border-(--puck-color-border) px-4 py-3 sm:px-6 sm:py-4">
                    <h2 className="text-base font-bold sm:text-lg">
                        История версий
                    </h2>
                    <button
                        onClick={handleClose}
                        className="p-1 text-2xl leading-none text-(--puck-color-text-muted) hover:text-(--puck-color-text)"
                        aria-label="Закрыть"
                    >
                        ×
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-6 sm:py-4">
                    {loading && (
                        <p className="text-sm text-(--puck-color-text-muted)">
                            Загрузка…
                        </p>
                    )}

                    {error && (
                        <p className="text-sm text-red-500">Ошибка: {error}</p>
                    )}

                    {!loading && !error && versions.length === 0 && (
                        <p className="text-sm text-(--puck-color-text-muted)">
                            Версий пока нет. Они появятся при следующей
                            публикации.
                        </p>
                    )}

                    {!loading && versions.length > 0 && (
                        <ul className="divide-y divide-(--puck-color-border)">
                            {versions.map((v) => (
                                <li key={v.id} className="py-3">
                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                                        <div className="min-w-0">
                                            <div className="text-sm font-medium">
                                                {new Date(
                                                    v.created_at,
                                                ).toLocaleString("ru-RU")}
                                            </div>
                                            <div className="truncate text-xs text-(--puck-color-text-muted)">
                                                {v.created_by?.full_name ||
                                                    v.created_by?.username ||
                                                    "—"}
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 gap-2 self-start sm:self-auto">
                                            <button
                                                className="rounded px-2 py-1 text-xs text-(--puck-color-interactive-active) hover:underline disabled:opacity-50"
                                                onClick={() =>
                                                    togglePreview(v.id)
                                                }
                                                disabled={
                                                    rollingBackId !== null
                                                }
                                            >
                                                {previewId === v.id
                                                    ? "Скрыть"
                                                    : "Просмотр"}
                                            </button>
                                            <button
                                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-red-500 hover:bg-red-500/10 hover:underline disabled:opacity-50"
                                                onClick={() => rollback(v.id)}
                                                disabled={
                                                    rollingBackId !== null
                                                }
                                            >
                                                {rollingBackId === v.id && (
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                )}
                                                Откатить
                                            </button>
                                        </div>
                                    </div>

                                    {previewId === v.id && (
                                        <div className="mt-3 overflow-hidden rounded-lg border border-(--puck-color-border)">
                                            {previewLoading ? (
                                                <p className="p-4 text-xs text-(--puck-color-text-muted)">
                                                    Загрузка…
                                                </p>
                                            ) : preview?.data ? (
                                                <div className="max-h-96 overflow-auto bg-(--bg-primary) text-(--text-primary)">
                                                    <SitePuckRenderer
                                                        kind={
                                                            RENDER_KIND[
                                                                storageKey
                                                            ]
                                                        }
                                                        data={preview.data}
                                                    />
                                                </div>
                                            ) : (
                                                <p className="p-4 text-xs text-(--puck-color-text-muted)">
                                                    Нет данных для превью
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}

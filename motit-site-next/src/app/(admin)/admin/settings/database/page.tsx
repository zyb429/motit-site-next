
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Database,
    AlertCircle,
    CheckCircle2,
} from "lucide-react";

import DatabaseStatus from "./components/DatabaseStatus";
import BackupActions from "./components/BackupActions";
import BackupList, {
    type BackupInfo,
} from "./components/BackupList";
import RestoreBackupDialog from "./components/RestoreBackupDialog";

type DatabaseInfo = {
    connected: boolean;
    version: string;
    database: string;
    serverTime: string;
    responseTime: number;
};

type Notice = {
    type: "success" | "error";
    message: string;
};

export default function DatabaseSettingsPage() {
    const [database, setDatabase] = useState<DatabaseInfo | null>(null);
    const [status, setStatus] = useState<
        "loading" | "connected" | "disconnected"
    >("loading");

    const [backups, setBackups] = useState<BackupInfo[]>([]);
    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [restoring, setRestoring] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [selectedBackup, setSelectedBackup] =
        useState<BackupInfo | null>(null);

    const [notice, setNotice] = useState<Notice | null>(null);
    const [pageError, setPageError] = useState<string | null>(null);


    type LoadResult =
        | {
              ok: true;
              status: "connected" | "disconnected";
              database: DatabaseInfo | null;
              backups: BackupInfo[];
              pageError: string | null;
          }
        | {
              ok: false;
              error: string;
          };

    const fetchData = useCallback(async (): Promise<LoadResult> => {
        try {
            const [statusResponse, backupsResponse] = await Promise.all([
                fetch("/api/admin/database/status", {
                    cache: "no-store",
                }),
                fetch("/api/admin/database/backups", {
                    cache: "no-store",
                }),
            ]);

            const statusData = await statusResponse.json().catch(() => ({}));
            const backupsData = await backupsResponse.json().catch(() => ({}));

            if (!backupsResponse.ok) {
                throw new Error(
                    backupsData.error ||
                        "Не удалось получить список резервных копий",
                );
            }

            const connected =
                statusData.status === "connected" &&
                Boolean(statusData.database);

            return {
                ok: true,
                status: connected ? "connected" : "disconnected",
                database: connected ? statusData.database : null,
                backups: Array.isArray(backupsData.backups)
                    ? backupsData.backups
                    : [],
                pageError:
                    !statusResponse.ok &&
                    statusData.status !== "disconnected"
                        ? statusData.error ||
                          "Не удалось проверить подключение к базе данных"
                        : null,
            };
        } catch (error) {
            return {
                ok: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "Не удалось загрузить информацию",
            };
        }
    }, []);

    const applyData = useCallback((result: LoadResult) => {
        if (!result.ok) {
            setPageError(result.error);
            setLoading(false);
            return;
        }

        setStatus(result.status);
        setDatabase(result.database);
        setBackups(result.backups);
        setPageError(result.pageError);
        setLoading(false);
    }, []);

    const refreshData = useCallback(async () => {
        setLoading(true);
        setPageError(null);

        const result = await fetchData();
        applyData(result);
    }, [fetchData, applyData]);

    useEffect(() => {
        let cancelled = false;

        void fetchData().then((result) => {
            if (!cancelled) {
                applyData(result);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [fetchData, applyData]);

    async function createBackup() {
        if (deleting || restoring || creating) return;

        setCreating(true);
        setNotice(null);

        try {
            const response = await fetch(
                "/api/admin/database/backups",
                {
                    method: "POST",
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.error || "Не удалось создать резервную копию",
                );
            }

            setNotice({
                type: "success",
                message: data.message || "Резервная копия создана",
            });

            await refreshData();
        } catch (error) {
            setNotice({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Ошибка создания резервной копии",
            });
        } finally {
            setCreating(false);
        }
    }

    async function deleteBackup(backup: BackupInfo) {
        if (restoring || deleting || creating) return;

        const confirmed = window.confirm(
            `Удалить резервную копию?\n\n${backup.id}\n\nЭто действие нельзя отменить.`,
        );

        if (!confirmed) return;

        setDeleting(true);
        setNotice(null);

        try {
            const response = await fetch(
                `/api/admin/database/backups/${encodeURIComponent(backup.id)}`,
                {
                    method: "DELETE",
                    cache: "no-store",
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.error || "Не удалось удалить резервную копию",
                );
            }

            setNotice({
                type: "success",
                message: data.message || "Резервная копия удалена",
            });

            await refreshData();
        } catch (error) {
            setNotice({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Ошибка удаления резервной копии",
            });
        } finally {
            setDeleting(false);
        }
    }

    async function restoreBackup() {
        if (!selectedBackup || deleting || creating || restoring) return;

        setRestoring(true);
        setNotice(null);

        try {
            const response = await fetch(
                "/api/admin/database/backups/restore",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        backupId: selectedBackup.id,
                        confirmation: `RESTORE ${selectedBackup.id}`,
                    }),
                },
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data.error || "Не удалось восстановить базу данных",
                );
            }

            setSelectedBackup(null);

            setNotice({
                type: "success",
                message:
                    data.message ||
                    "База данных успешно восстановлена",
            });

            await refreshData();
        } catch (error) {
            setNotice({
                type: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Ошибка восстановления базы данных",
            });
        } finally {
            setRestoring(false);
        }
    }

    return (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-(--bg-primary)">
            <header className="shrink-0 bg-(--bg-card) border-b border-(--border)">
                <div className="min-h-20 px-4 sm:px-6 max-w-6xl mx-auto w-full flex items-center">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link
                            href="/admin/settings"
                            aria-label="Назад к настройкам"
                            className="text-(--text-muted) hover:text-(--text-primary) transition-colors shrink-0"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Link>

                        <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-lg bg-(--accent-dim) flex items-center justify-center shrink-0">
                            <Database className="h-5 w-5 sm:h-6 sm:w-6 text-(--accent)" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="text-base sm:text-xl font-bold text-(--text-primary) truncate">
                                База данных
                            </h1>
                            <p className="text-xs sm:text-sm text-(--text-secondary) truncate">
                                Состояние, резервное копирование и восстановление
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
                <div className="max-w-6xl mx-auto w-full space-y-5">
                    {notice && (
                        <div
                            role="status"
                            className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                                notice.type === "success"
                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                                    : "border-red-500/30 bg-red-500/10 text-red-500"
                            }`}
                        >
                            {notice.type === "success" ? (
                                <CheckCircle2 className="h-5 w-5 shrink-0" />
                            ) : (
                                <AlertCircle className="h-5 w-5 shrink-0" />
                            )}
                            <span>{notice.message}</span>
                        </div>
                    )}

                    {pageError && (
                        <div
                            role="alert"
                            className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-500"
                        >
                            <AlertCircle className="h-5 w-5 shrink-0" />
                            <span>{pageError}</span>
                        </div>
                    )}

                    <DatabaseStatus
                        status={status}
                        database={database}
                        backupsCount={backups.length}
                        latestBackup={backups[0] ?? null}
                    />

                    <BackupActions
                        creating={creating || deleting || restoring}
                        refreshing={loading || deleting || restoring}
                        onCreate={createBackup}
                        onRefresh={refreshData}
                    />

                    <BackupList
                        backups={backups}
                        loading={loading}
                        restoring={restoring}
                        deleting={deleting || creating}
                        onRestore={setSelectedBackup}
                        onDelete={deleteBackup}
                    />

                    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-xs text-(--text-muted)">
                        <strong className="text-(--text-primary)">
                            Важно:
                        </strong>{" "}
                        резервные копии в Docker volume защищают от потери
                        данных при пересоздании контейнера, но не заменяют
                        внешнее резервное хранилище. Для production следует
                        дополнительно настроить копирование на отдельный
                        сервер или объектное хранилище.
                    </div>
                </div>
            </main>

            <RestoreBackupDialog
                key={selectedBackup?.id ?? "no-backup"}
                backup={selectedBackup}
                restoring={restoring}
                onClose={() => {
                    if (!restoring) setSelectedBackup(null);
                }}
                onConfirm={restoreBackup}
            />
        </div>
    );
}

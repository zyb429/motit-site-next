import {
    Download,
    RotateCcw,
    Database,
    Clock,
    Trash2,
} from "lucide-react";

export type BackupInfo = {
    id: string;
    size: number;
    createdAt: string;
};

type Props = {
    backups: BackupInfo[];
    loading: boolean;
    restoring: boolean;
    deleting: boolean;
    onRestore: (backup: BackupInfo) => void;
    onDelete: (backup: BackupInfo) => void;
};

function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} Б`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
    if (bytes < 1024 * 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(2)} МБ`;
    }

    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ГБ`;
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("ru-RU", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(new Date(value));
}

export default function BackupList({
    backups,
    loading,
    restoring,
    deleting,
    onRestore,
    onDelete,
}: Props) {
    const actionsDisabled = restoring || deleting;

    return (
        <section className="rounded-xl border border-(--border) bg-(--bg-card) overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-(--border)">
                <h2 className="text-base font-semibold text-(--text-primary)">
                    Резервные копии
                </h2>
                <p className="text-sm text-(--text-muted) mt-1">
                    Список сохранённых копий базы данных
                </p>
            </div>

            {loading ? (
                <div className="p-10 text-center text-sm text-(--text-muted)">
                    Загрузка резервных копий...
                </div>
            ) : backups.length === 0 ? (
                <div className="p-10 flex flex-col items-center text-center">
                    <Database className="h-9 w-9 text-(--text-muted) mb-3" />
                    <p className="text-sm font-medium text-(--text-primary)">
                        Резервных копий пока нет
                    </p>
                    <p className="text-xs text-(--text-muted) mt-1">
                        Создайте первую копию с помощью кнопки выше.
                    </p>
                </div>
            ) : (
                <div className="divide-y divide-(--border)">
                    {backups.map((backup) => (
                        <div
                            key={backup.id}
                            className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="flex items-start gap-3 min-w-0">
                                <div className="h-10 w-10 shrink-0 rounded-lg bg-(--accent-dim) flex items-center justify-center">
                                    <Database className="h-5 w-5 text-(--accent)" />
                                </div>

                                <div className="min-w-0">
                                    <div className="text-sm font-medium text-(--text-primary) break-all">
                                        {backup.id}
                                    </div>

                                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--text-muted)">
                                        <span>{formatSize(backup.size)}</span>

                                        <span className="inline-flex items-center gap-1">
                                            <Clock className="h-3 w-3" />
                                            {formatDate(backup.createdAt)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap shrink-0 gap-2">
                                <a
                                    href={`/api/admin/database/backups/${encodeURIComponent(backup.id)}/download`}
                                    aria-disabled={actionsDisabled}
                                    onClick={(event) => {
                                        if (actionsDisabled) {
                                            event.preventDefault();
                                        }
                                    }}
                                    className={`inline-flex items-center justify-center gap-2 rounded-lg border border-(--border) px-3 py-2 text-xs font-medium text-(--text-primary) hover:bg-(--bg-hover) transition-colors ${
                                        actionsDisabled
                                            ? "pointer-events-none opacity-50"
                                            : ""
                                    }`}
                                >
                                    <Download className="h-4 w-4" />
                                    Скачать
                                </a>

                                <button
                                    type="button"
                                    onClick={() => onRestore(backup)}
                                    disabled={actionsDisabled}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-500/30 px-3 py-2 text-xs font-medium text-amber-500 hover:bg-amber-500/10 disabled:opacity-50 transition-colors"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    Восстановить
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onDelete(backup)}
                                    disabled={actionsDisabled}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-500/30 px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
                                >
                                    <Trash2 className="h-4 w-4" />
                                    Удалить
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}

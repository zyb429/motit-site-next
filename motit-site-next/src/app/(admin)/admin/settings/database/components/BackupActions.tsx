import { RefreshCw, ShieldCheck, DatabaseBackup } from "lucide-react";

type Props = {
    creating: boolean;
    refreshing: boolean;
    onCreate: () => void;
    onRefresh: () => void;
};

export default function BackupActions({
    creating,
    refreshing,
    onCreate,
    onRefresh,
}: Props) {
    return (
        <section className="rounded-xl border border-(--border) bg-(--bg-card) p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex gap-3">
                    <div className="h-10 w-10 shrink-0 rounded-lg bg-(--accent-dim) flex items-center justify-center">
                        <DatabaseBackup className="h-5 w-5 text-(--accent)" />
                    </div>

                    <div>
                        <h2 className="text-base font-semibold text-(--text-primary)">
                            Резервное копирование
                        </h2>
                        <p className="text-sm text-(--text-muted) mt-1">
                            Создайте резервную копию текущей базы данных.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={refreshing || creating}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-(--border) px-4 py-2.5 text-sm font-medium text-(--text-primary) hover:bg-(--bg-hover) disabled:opacity-50 transition-colors"
                    >
                        <RefreshCw
                            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                        />
                        Обновить
                    </button>

                    <button
                        type="button"
                        onClick={onCreate}
                        disabled={creating || refreshing}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-(--accent) px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
                    >
                        <DatabaseBackup className="h-4 w-4" />
                        {creating ? "Создание..." : "Создать копию"}
                    </button>
                </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg bg-(--bg-secondary) p-3 text-xs text-(--text-muted)">
                <ShieldCheck className="h-4 w-4 shrink-0 text-(--accent)" />
                <span>
                    Копии сохраняются в отдельном каталоге сервера и доступны
                    администраторам для скачивания и восстановления.
                </span>
            </div>
        </section>
    );
}

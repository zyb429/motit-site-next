type DatabaseInfo = {
    connected: boolean;
    version: string;
    database: string;
    serverTime: string;
    responseTime: number;
};

type BackupInfo = {
    id: string;
    size: number;
    createdAt: string;
};

type Props = {
    status: "loading" | "connected" | "disconnected";
    database: DatabaseInfo | null;
    backupsCount: number;
    latestBackup: BackupInfo | null;
};

function formatDate(value: string) {
    return new Intl.DateTimeFormat("ru-RU", {
        dateStyle: "long",
        timeStyle: "short",
    }).format(new Date(value));
}

export default function DatabaseStatus({
    status,
    database,
    backupsCount,
    latestBackup,
}: Props) {
    return (
        <section className="rounded-xl border border-(--border) bg-(--bg-card) p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                    <h2 className="text-base font-semibold text-(--text-primary)">
                        Состояние базы данных
                    </h2>
                    <p className="text-sm text-(--text-muted) mt-1">
                        Информация о подключении и резервных копиях
                    </p>
                </div>

                <span
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
                        status === "connected"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : status === "disconnected"
                              ? "bg-red-500/10 text-red-500"
                              : "bg-(--bg-secondary) text-(--text-muted)"
                    }`}
                >
                    <span
                        className={`h-2 w-2 rounded-full ${
                            status === "connected"
                                ? "bg-emerald-500"
                                : status === "disconnected"
                                  ? "bg-red-500"
                                  : "bg-current animate-pulse"
                        }`}
                    />
                    {status === "connected"
                        ? "Подключена"
                        : status === "disconnected"
                          ? "Нет подключения"
                          : "Проверка..."}
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-lg bg-(--bg-secondary) p-4">
                    <div className="text-xs text-(--text-muted) mb-2">
                        СУБД
                    </div>
                    <div className="text-sm font-semibold text-(--text-primary) break-all">
                        {database?.version ?? "—"}
                    </div>
                </div>

                <div className="rounded-lg bg-(--bg-secondary) p-4">
                    <div className="text-xs text-(--text-muted) mb-2">
                        База данных
                    </div>
                    <div className="text-sm font-semibold text-(--text-primary) break-all">
                        {database?.database ?? "—"}
                    </div>
                </div>

                <div className="rounded-lg bg-(--bg-secondary) p-4">
                    <div className="text-xs text-(--text-muted) mb-2">
                        Время ответа
                    </div>
                    <div className="text-sm font-semibold text-(--text-primary)">
                        {database ? `${database.responseTime} мс` : "—"}
                    </div>
                </div>

                <div className="rounded-lg bg-(--bg-secondary) p-4">
                    <div className="text-xs text-(--text-muted) mb-2">
                        Резервные копии
                    </div>
                    <div className="text-sm font-semibold text-(--text-primary)">
                        {backupsCount}
                    </div>
                </div>
            </div>

            <div className="mt-4 pt-4 border-t border-(--border) space-y-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-(--text-muted)">
                        Время сервера БД
                    </span>
                    <span className="text-(--text-primary)">
                        {database?.serverTime
                            ? formatDate(database.serverTime)
                            : "Недоступно"}
                    </span>
                </div>

                <div className="flex flex-wrap justify-between gap-2">
                    <span className="text-(--text-muted)">
                        Последняя резервная копия
                    </span>
                    <span className="text-(--text-primary)">
                        {latestBackup
                            ? formatDate(latestBackup.createdAt)
                            : "Копий пока нет"}
                    </span>
                </div>
            </div>
        </section>
    );
}

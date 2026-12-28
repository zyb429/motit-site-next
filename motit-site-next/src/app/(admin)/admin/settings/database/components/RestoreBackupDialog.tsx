"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import type { BackupInfo } from "./BackupList";

type Props = {
    backup: BackupInfo | null;
    restoring: boolean;
    onClose: () => void;
    onConfirm: () => void;
};

export default function RestoreBackupDialog({
    backup,
    restoring,
    onClose,
    onConfirm,
}: Props) {
    const [confirmation, setConfirmation] = useState("");

    useEffect(() => {
        setConfirmation("");
    }, [backup?.id]);

    if (!backup) return null;

    const expectedConfirmation = `RESTORE ${backup.id}`;
    const isConfirmed = confirmation === expectedConfirmation;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !restoring) {
                    onClose();
                }
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="restore-dialog-title"
                className="w-full max-w-lg rounded-xl border border-(--border) bg-(--bg-card) shadow-2xl"
            >
                <div className="flex items-center justify-between p-5 border-b border-(--border)">
                    <h2
                        id="restore-dialog-title"
                        className="font-semibold text-(--text-primary)"
                    >
                        Восстановление базы данных
                    </h2>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={restoring}
                        aria-label="Закрыть"
                        className="text-(--text-muted) hover:text-(--text-primary) disabled:opacity-50"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="p-5 space-y-4">
                    <div className="flex gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
                        <div className="text-sm text-(--text-primary)">
                            <p className="font-semibold text-amber-500">
                                Внимание: операция изменит данные сайта
                            </p>
                            <p className="mt-1 text-(--text-secondary)">
                                Текущее содержимое базы будет заменено
                                содержимым выбранной резервной копии.
                                Перед восстановлением сервер создаст
                                дополнительную копию текущего состояния.
                            </p>
                        </div>
                    </div>

                    <div>
                        <div className="text-xs text-(--text-muted) mb-1">
                            Выбранная копия
                        </div>
                        <div className="rounded-lg bg-(--bg-secondary) p-3 text-sm text-(--text-primary) break-all">
                            {backup.id}
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="restore-confirmation"
                            className="block text-sm text-(--text-primary) mb-2"
                        >
                            Для подтверждения введите:
                            <span className="block mt-1 font-mono text-xs text-amber-500 break-all">
                                {expectedConfirmation}
                            </span>
                        </label>

                        <input
                            id="restore-confirmation"
                            type="text"
                            value={confirmation}
                            onChange={(event) =>
                                setConfirmation(event.target.value)
                            }
                            disabled={restoring}
                            autoComplete="off"
                            spellCheck={false}
                            placeholder="RESTORE ..."
                            className="w-full rounded-lg border border-(--border) bg-(--bg-primary) px-3 py-2.5 text-sm text-(--text-primary) outline-none focus:border-(--accent) disabled:opacity-50"
                        />
                    </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 p-5 border-t border-(--border)">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={restoring}
                        className="rounded-lg border border-(--border) px-4 py-2.5 text-sm text-(--text-primary) hover:bg-(--bg-hover) disabled:opacity-50"
                    >
                        Отмена
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={!isConfirmed || restoring}
                        className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-40"
                    >
                        {restoring ? "Восстановление..." : "Восстановить базу"}
                    </button>
                </div>
            </div>
        </div>
    );
}

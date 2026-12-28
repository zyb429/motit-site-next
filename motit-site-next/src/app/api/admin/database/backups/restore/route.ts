import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
    createDatabaseBackup,
    getBackupPath,
    restoreDatabaseBackup,
} from "@/lib/database-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: NextRequest) {
    const user = await getCurrentUser().catch(() => null);

    if (!user) {
        return NextResponse.json(
            { error: "Необходима авторизация" },
            { status: 401 },
        );
    }

    if (!user.isAdmin) {
        return NextResponse.json(
            { error: "Недостаточно прав" },
            { status: 403 },
        );
    }

    let body: {
        backupId?: string;
        confirmation?: string;
    };

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Некорректный JSON" },
            { status: 400 },
        );
    }

    const backupId = body.backupId;

    if (!backupId || typeof backupId !== "string") {
        return NextResponse.json(
            { error: "Не указана резервная копия" },
            { status: 400 },
        );
    }

    if (body.confirmation !== `RESTORE ${backupId}`) {
        return NextResponse.json(
            {
                error: `Для подтверждения отправьте confirmation: RESTORE ${backupId}`,
            },
            { status: 400 },
        );
    }

    try {
        const filePath = await getBackupPath(backupId);

        // Сохраняем текущее состояние перед восстановлением.
        const safetyBackup = await createDatabaseBackup(
            "-before-restore",
        );

        await restoreDatabaseBackup(filePath);

        return NextResponse.json({
            success: true,
            message: "База данных успешно восстановлена",
            restoredBackup: backupId,
            safetyBackup,
        });
    } catch (error) {
        console.error("[admin/database/restore]", error);

        return NextResponse.json(
            {
                error:
                    "Не удалось восстановить базу данных. Проверьте резервную копию и доступность MariaDB.",
            },
            { status: 500 },
        );
    }
}

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
    getDatabaseStatus,
    listDatabaseBackups,
} from "@/lib/database-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
    try {
        const user = await getCurrentUser();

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

        const [database, backups] = await Promise.all([
            getDatabaseStatus(),
            listDatabaseBackups(),
        ]);

        return NextResponse.json(
            {
                database,
                backupsCount: backups.length,
                latestBackup: backups[0] ?? null,
            },
            {
                headers: { "Cache-Control": "no-store" },
            },
        );
    } catch (error) {
        console.error("[admin/database]", error);

        return NextResponse.json(
            {
                error: "Не удалось получить информацию о базе данных",
            },
            { status: 503 },
        );
    }
}

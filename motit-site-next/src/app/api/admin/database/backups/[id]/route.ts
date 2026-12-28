import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
    deleteDatabaseBackup,
    isValidBackupId,
} from "@/lib/database-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
    params: Promise<{
        id: string;
    }>;
};

export async function DELETE(
    _request: Request,
    context: RouteContext,
) {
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

        const { id } = await context.params;

        if (!isValidBackupId(id)) {
            return NextResponse.json(
                { error: "Некорректное имя резервной копии" },
                { status: 400 },
            );
        }

        await deleteDatabaseBackup(id);

        return NextResponse.json(
            {
                success: true,
                message: "Резервная копия удалена",
                backupId: id,
            },
            {
                headers: {
                    "Cache-Control": "no-store",
                },
            },
        );
    } catch (error) {
        const code = (error as NodeJS.ErrnoException)?.code;

        if (code === "ENOENT") {
            return NextResponse.json(
                { error: "Резервная копия не найдена" },
                { status: 404 },
            );
        }

        console.error("[admin/database/backups:DELETE]", error);

        return NextResponse.json(
            { error: "Не удалось удалить резервную копию" },
            { status: 500 },
        );
    }
}

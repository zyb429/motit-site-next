import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
    createDatabaseBackup,
    listDatabaseBackups,
} from "@/lib/database-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

async function requireAdmin() {
    const user = await getCurrentUser();

    if (!user) {
        return {
            response: NextResponse.json(
                { error: "Необходима авторизация" },
                { status: 401 },
            ),
        };
    }

    if (!user.isAdmin) {
        return {
            response: NextResponse.json(
                { error: "Недостаточно прав" },
                { status: 403 },
            ),
        };
    }

    return { response: null };
}

export async function GET() {
    try {
        const auth = await requireAdmin();

        if (auth.response) {
            return auth.response;
        }

        const backups = await listDatabaseBackups();

        return NextResponse.json(
            { backups },
            {
                headers: { "Cache-Control": "no-store" },
            },
        );
    } catch (error) {
        console.error("[admin/database/backups:GET]", error);

        return NextResponse.json(
            { error: "Не удалось получить список резервных копий" },
            { status: 500 },
        );
    }
}

export async function POST() {
    try {
        const auth = await requireAdmin();

        if (auth.response) {
            return auth.response;
        }

        const backup = await createDatabaseBackup();

        return NextResponse.json(
            {
                success: true,
                message: "Резервная копия успешно создана",
                backup,
            },
            { status: 201 },
        );
    } catch (error) {
        console.error("[admin/database/backups:POST]", error);

        return NextResponse.json(
            {
                error:
                    "Не удалось создать резервную копию. Проверьте наличие mariadb-dump на сервере.",
            },
            { status: 500 },
        );
    }
}

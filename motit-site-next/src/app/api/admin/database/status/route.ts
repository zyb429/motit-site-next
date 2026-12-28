import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDatabaseStatus } from "@/lib/database-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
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

    try {
        const database = await getDatabaseStatus();

        return NextResponse.json(
            { status: "connected", database },
            {
                headers: { "Cache-Control": "no-store" },
            },
        );
    } catch (error) {
        console.error("[admin/database/status]", error);

        return NextResponse.json(
            {
                status: "disconnected",
                error: "Нет подключения к базе данных",
            },
            {
                status: 503,
                headers: { "Cache-Control": "no-store" },
            },
        );
    }
}

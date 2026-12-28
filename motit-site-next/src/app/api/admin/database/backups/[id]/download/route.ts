import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBackupPath } from "@/lib/database-backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
    params: Promise<{ id: string }>;
};

export async function GET(
    _request: NextRequest,
    context: RouteContext,
) {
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
        const { id } = await context.params;
        const filePath = await getBackupPath(id);
        const fileInfo = await stat(filePath);

        if (!fileInfo.isFile()) {
            return NextResponse.json(
                { error: "Файл не найден" },
                { status: 404 },
            );
        }

        const stream = Readable.toWeb(
            createReadStream(filePath),
        ) as ReadableStream;

        return new NextResponse(stream, {
            headers: {
                "Content-Type": "application/gzip",
                "Content-Length": String(fileInfo.size),
                "Content-Disposition": `attachment; filename="${id}"`,
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (error) {
        console.error("[admin/database/backup-download]", error);

        return NextResponse.json(
            { error: "Резервная копия не найдена или недоступна" },
            { status: 404 },
        );
    }
}

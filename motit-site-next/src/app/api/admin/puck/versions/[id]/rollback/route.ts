// src/app/api/admin/puck/versions/[id]/rollback/route.ts
export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isPuckKey, rollbackPuckVersion } from "@/lib/db/puck";

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const user = await getCurrentUser();
    if (!user?.isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const key = req.nextUrl.searchParams.get("key") ?? "";
    if (!isPuckKey(key)) {
        return NextResponse.json({ error: "Unknown key" }, { status: 400 });
    }

    const { id } = await params;
    const versionId = Number(id);
    if (!Number.isInteger(versionId) || versionId <= 0) {
        return NextResponse.json({ error: "Bad version id" }, { status: 400 });
    }

    const ok = await rollbackPuckVersion(key, versionId, user.id);
    if (!ok) {
        return NextResponse.json(
            { error: "Version not found" },
            { status: 404 },
        );
    }
    return NextResponse.json({ ok: true });
}

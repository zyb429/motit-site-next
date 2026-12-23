// src/app/api/admin/puck/versions/[id]/route.ts
export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPuckVersion, isPuckKey } from "@/lib/db/puck";

export async function GET(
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

    const version = await getPuckVersion(key, versionId);
    if (!version) {
        return NextResponse.json(
            { error: "Version not found" },
            { status: 404 },
        );
    }

    return NextResponse.json(version, {
        headers: { "Cache-Control": "no-store" },
    });
}

// src/app/api/admin/puck/versions/route.ts
export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isPuckKey, listPuckVersions } from "@/lib/db/puck";

export async function GET(req: NextRequest) {
    const user = await getCurrentUser();
    if (!user?.isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const key = req.nextUrl.searchParams.get("key") ?? "";
    if (!isPuckKey(key)) {
        return NextResponse.json({ error: "Unknown key" }, { status: 400 });
    }

    const versions = await listPuckVersions(key);
    return NextResponse.json(versions, {
        headers: { "Cache-Control": "no-store" },
    });
}

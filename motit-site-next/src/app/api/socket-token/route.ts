import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth";
import { createSocketToken } from "@/lib/socket-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 },
            );
        }

        const token = createSocketToken(user.uuid);

        return NextResponse.json(
            { token },
            {
                headers: {
                    "Cache-Control": "no-store, private",
                    Pragma: "no-cache",
                },
            },
        );
    } catch (error) {
        console.error("[socket-token] Failed:", error);

        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 },
        );
    }
}

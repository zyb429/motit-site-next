// src/app/api/admin/clients/route.ts
export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const CLIENT_ROLES = ["client", "authenticated"];

export async function GET() {
    const user = await getCurrentUser();
    if (!user?.isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rows = await prisma.users.findMany({
        where: {
            users_role_lnk: { some: { roles: { name: { in: CLIENT_ROLES } } } },
        },
        select: {
            uuid: true,
            full_name: true,
            username: true,
            email: true,
            avatar_url: true,
        },
        orderBy: { created_at: "desc" },
    });

    return NextResponse.json(
        rows.map((row) => ({
            uuid: row.uuid,
            name: row.full_name || row.username || row.email || row.uuid,
            avatar: row.avatar_url,
        })),
        { headers: { "Cache-Control": "no-store" } },
    );
}

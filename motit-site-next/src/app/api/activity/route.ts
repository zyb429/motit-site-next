// src/app/api/activity/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { Prisma } from "@generated/prisma";

// Prisma returns BigInt for BIGINT columns (e.g. Activity.id).
// JSON.stringify cannot serialize BigInt — convert to string.
function serializeBigInt<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_, v) =>
      typeof v === "bigint" ? v.toString() : v,
    ),
  ) as T;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }

    const url = new URL(request.url);
    const page = Math.max(Number(url.searchParams.get("page") ?? 1) || 1, 1);
    const pageSize = Math.min(
      Math.max(Number(url.searchParams.get("pageSize") ?? 20) || 20, 1),
      100,
    );

    const targetType = url.searchParams.get("targetType") ?? undefined;
    const action = url.searchParams.get("action") ?? undefined;
    const actorUuid = url.searchParams.get("actorUuid") ?? undefined;

    const conditions: Prisma.ActivityWhereInput[] = [];
    if (targetType) conditions.push({ target_type: targetType });
    if (action) conditions.push({ action });
    if (actorUuid) conditions.push({ actor_uuid: actorUuid });

    if (user.role === "client") {
      conditions.push({
        OR: [
          { NOT: { action: "comment" } },
          {
            action: "comment",
            meta: { path: "$.isInternal", equals: false },
          },
        ],
      });
    }

    const where: Prisma.ActivityWhereInput =
      conditions.length > 0 ? { AND: conditions } : {};

    const [items, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        orderBy: { created_at: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          actor: {
            select: { uuid: true, full_name: true, username: true },
          },
        },
      }),
      prisma.activity.count({ where }),
    ]);

    return NextResponse.json({
      data: serializeBigInt(items),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (error) {
    console.error("GET /api/activity failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal error" },
      { status: 500 },
    );
  }
}
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import {
    buildAudienceConditions,
    getAudiencesForRole,
} from "@/lib/announcement-audience";

const AUDIENCE_VALUES = [
    "all",
    "admin",
    "worker",
    "client",
    "statistics",
] as const;

const createSchema = z.object({
    title: z.string().min(3).max(200),
    message: z.string().min(3).max(2000),
    audience: z
        .array(z.enum(AUDIENCE_VALUES))
        .min(1)
        .max(AUDIENCE_VALUES.length)
        .default(["all"])
        .refine(
            (values) => (values.includes("all") ? values.length === 1 : true),
            {
                message:
                    "Нельзя совмещать «Все пользователи» с другими аудиториями",
            },
        ),
});

export async function GET() {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({ error: "Не авторизован" }, { status: 401 });
    }

    const roles = getAudiencesForRole(user.role);

    const announcements = await prisma.announcements.findMany({
        where: {
            is_active: true,
            OR: buildAudienceConditions(roles),
        },
        orderBy: {
            created_at: "desc",
        },
        take: 20,
    });

    return NextResponse.json({
        data: announcements,
    });
}

export async function POST(request: NextRequest) {
    const user = await getCurrentUser();

    if (!user || user.role !== "admin") {
        return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
    }

    let body: unknown;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { error: "Некорректный JSON" },
            { status: 400 },
        );
    }

    const parsed = createSchema.safeParse(body);

    if (!parsed.success) {
        return NextResponse.json(
            { error: z.flattenError(parsed.error) },
            { status: 400 },
        );
    }

    const audience = parsed.data.audience.join(",");

    const announcement = await prisma.announcements.create({
        data: {
            uuid: randomUUID(),
            title: parsed.data.title,
            message: parsed.data.message,
            audience,
            created_by_id: user.id,
        },
    });

    await logActivity({
        actorUuid: user.uuid,
        targetType: "announcement",
        targetId: announcement.id,
        action: "create",
        meta: {
            title: announcement.title,
            audience: parsed.data.audience,
            isInternal: true,
        },
    });

    return NextResponse.json({ data: announcement }, { status: 201 });
}

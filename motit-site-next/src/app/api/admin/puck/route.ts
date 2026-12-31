import { NextResponse } from "next/server";
import { z } from "zod";
import type { Data } from "@puckeditor/core";

import { getCurrentUser } from "@/lib/auth";
import { savePuckDoc, PUCK_KEYS } from "@/lib/db/puck";

export const dynamic = "force-dynamic";

const puckItemSchema = z
    .object({
        type: z.string().min(1),
        props: z.object({}).passthrough().optional(),
    })
    .passthrough();

const puckDataSchema = z
    .object({
        content: z.array(puckItemSchema),
        root: z.object({}).passthrough(),
        zones: z.object({}).passthrough().optional(),
    })
    .passthrough();

const saveSchema = z.object({
    key: z.enum(PUCK_KEYS),
    data: puckDataSchema,
});

export async function POST(req: Request) {
    const user = await getCurrentUser();

    if (!user?.isAdmin) {
        return NextResponse.json(
            { error: "Доступ запрещён" },
            { status: 403 },
        );
    }

    let body: unknown;

    try {
        body = await req.json();
    } catch {
        return NextResponse.json(
            { error: "Некорректный JSON" },
            { status: 400 },
        );
    }

    const parsed = saveSchema.safeParse(body);

    if (!parsed.success) {
        return NextResponse.json(
            {
                error: "Некорректные данные редактора",
                issues: parsed.error.issues,
            },
            { status: 400 },
        );
    }

    try {
        await savePuckDoc(
            parsed.data.key,
            parsed.data.data as Data,
            user.id,
        );

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("[admin/puck] Save failed:", error);

        return NextResponse.json(
            { error: "Не удалось сохранить изменения редактора" },
            { status: 500 },
        );
    }
}

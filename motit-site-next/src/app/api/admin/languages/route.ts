import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { lowlight } from "@/lib/lowlight";

export const dynamic = "force-dynamic";

const createLanguageSchema = z.object({
    code: z
        .string()
        .trim()
        .min(1)
        .max(50)
        .regex(/^[a-z0-9][a-z0-9_+#.-]*$/i),
    label: z.string().trim().min(1).max(100).optional(),
});

async function requireAdmin() {
    const user = await getCurrentUser();

    if (!user?.isAdmin) {
        return null;
    }

    return user;
}

export async function GET() {
    const user = await requireAdmin();

    if (!user) {
        return NextResponse.json(
            { error: "Доступ запрещён" },
            { status: 403 },
        );
    }

    try {
        const languages = await prisma.codeLanguage.findMany({
            orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
        });

        return NextResponse.json(languages, {
            headers: { "Cache-Control": "no-store" },
        });
    } catch (error) {
        console.error("[admin/languages] GET failed:", error);

        return NextResponse.json(
            { error: "Не удалось загрузить языки" },
            { status: 500 },
        );
    }
}

export async function POST(req: Request) {
    const user = await requireAdmin();

    if (!user) {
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

    const parsed = createLanguageSchema.safeParse(body);

    if (!parsed.success) {
        return NextResponse.json(
            {
                error: "Некорректные данные",
                issues: parsed.error.issues,
            },
            { status: 400 },
        );
    }

    const code = parsed.data.code.toLowerCase();
    const label = parsed.data.label;

    if (!lowlight.registered(code)) {
        return NextResponse.json(
            {
                error: `Язык "${code}" не найден в highlight.js`,
            },
            { status: 400 },
        );
    }

    try {
        const created = await prisma.codeLanguage.create({
            data: {
                code,
                label: label || code,
                enabled: true,
            },
        });

        return NextResponse.json(created, { status: 201 });
    } catch (error) {
        const err = error as { code?: string };

        if (err.code === "P2002") {
            return NextResponse.json(
                { error: `Язык "${code}" уже добавлен` },
                { status: 409 },
            );
        }

        console.error("[admin/languages] POST failed:", error);

        return NextResponse.json(
            { error: "Ошибка сохранения языка" },
            { status: 500 },
        );
    }
}

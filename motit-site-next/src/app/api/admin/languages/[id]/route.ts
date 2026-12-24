import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const updateLanguageSchema = z
    .object({
        enabled: z.boolean().optional(),
        label: z.string().trim().min(1).max(100).optional(),
        sortOrder: z.number().int().min(0).optional(),
    })
    .strict()
    .refine(
        (data) => Object.values(data).some((value) => value !== undefined),
        { message: "Нет полей для обновления" },
    );

async function requireAdmin() {
    const user = await getCurrentUser();

    if (!user?.isAdmin) {
        return null;
    }

    return user;
}

async function parseId(params: Promise<{ id: string }>) {
    const { id: idStr } = await params;
    const id = Number(idStr);

    if (!Number.isInteger(id) || id <= 0) {
        return null;
    }

    return id;
}

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const user = await requireAdmin();

    if (!user) {
        return NextResponse.json(
            { error: "Доступ запрещён" },
            { status: 403 },
        );
    }

    const id = await parseId(params);

    if (id === null) {
        return NextResponse.json(
            { error: "Некорректный ID" },
            { status: 400 },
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

    const parsed = updateLanguageSchema.safeParse(body);

    if (!parsed.success) {
        return NextResponse.json(
            {
                error: "Некорректные данные",
                issues: parsed.error.issues,
            },
            { status: 400 },
        );
    }

    try {
        const updated = await prisma.codeLanguage.update({
            where: { id },
            data: parsed.data,
        });

        return NextResponse.json(updated);
    } catch (error) {
        const err = error as { code?: string };

        if (err.code === "P2025") {
            return NextResponse.json(
                { error: "Язык не найден" },
                { status: 404 },
            );
        }

        console.error("[admin/languages] PATCH failed:", error);

        return NextResponse.json(
            { error: "Ошибка обновления языка" },
            { status: 500 },
        );
    }
}

export async function DELETE(
    _req: Request,
    { params }: { params: Promise<{ id: string }> },
) {
    const user = await requireAdmin();

    if (!user) {
        return NextResponse.json(
            { error: "Доступ запрещён" },
            { status: 403 },
        );
    }

    const id = await parseId(params);

    if (id === null) {
        return NextResponse.json(
            { error: "Некорректный ID" },
            { status: 400 },
        );
    }

    try {
        await prisma.codeLanguage.delete({
            where: { id },
        });

        return new Response(null, { status: 204 });
    } catch (error) {
        const err = error as { code?: string };

        if (err.code === "P2025") {
            return NextResponse.json(
                { error: "Язык не найден" },
                { status: 404 },
            );
        }

        console.error("[admin/languages] DELETE failed:", error);

        return NextResponse.json(
            { error: "Ошибка удаления языка" },
            { status: 500 },
        );
    }
}

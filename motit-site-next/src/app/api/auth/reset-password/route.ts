export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
    logSecurityEvent,
    getSecurityRequestMetadata,
} from "@/lib/security-log";

async function safeLogSecurityEvent(
    data: Parameters<typeof logSecurityEvent>[0],
) {
    try {
        await logSecurityEvent(data);
    } catch (error) {
        console.error(
            "[SecurityLog] Failed to record password reset event:",
            error,
        );
    }
}

export async function POST(request: NextRequest) {
    let subjectUuid: string | null = null;

    const requestMetadata = getSecurityRequestMetadata(request);

    async function logFailure(reason: string) {
        await safeLogSecurityEvent({
            event: "password_reset_failed",
            status: "failure",
            severity: "warning",
            subjectUuid,
            ...requestMetadata,
            meta: { reason },
        });
    }

    try {
        const body = await request.json().catch(() => null);

        const token = body?.token;
        const password = body?.password;

        if (typeof token !== "string" || !token.trim()) {
            await logFailure("invalid_token");
            return NextResponse.json(
                { error: "Неверный токен" },
                { status: 400 },
            );
        }

        if (typeof password !== "string" || password.length < 8) {
            await logFailure("invalid_password");
            return NextResponse.json(
                { error: "Пароль должен быть не короче 8 символов" },
                { status: 400 },
            );
        }

        const user = await prisma.users.findFirst({
            where: {
                reset_password_token: token.trim(),
            },
            select: {
                id: true,
                uuid: true,
                reset_password_expires: true,
            },
        });

        if (!user || !user.reset_password_expires) {
            await logFailure("invalid_or_missing_token");
            return NextResponse.json(
                { error: "Ссылка недействительна" },
                { status: 400 },
            );
        }

        subjectUuid = user.uuid;

        if (user.reset_password_expires < new Date()) {
            await logFailure("expired_token");
            return NextResponse.json(
                { error: "Ссылка истекла, запросите новую" },
                { status: 400 },
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await prisma.users.update({
            where: { id: user.id },
            data: {
                password_hash: hashedPassword,
                reset_password_token: null,
                reset_password_expires: null,
                updated_at: new Date(),
            },
        });

        await safeLogSecurityEvent({
            event: "password_reset_completed",
            status: "success",
            severity: "warning",
            subjectUuid: user.uuid,
            ...requestMetadata,
            meta: {
                method: "email_token",
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[api/auth/reset-password] error:", error);

        await logFailure("internal_error");

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 },
        );
    }
}

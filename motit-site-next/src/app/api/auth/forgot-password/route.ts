export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { prisma } from "@/lib/prisma";
import {
    logSecurityEvent,
    getSecurityRequestMetadata,
} from "@/lib/security-log";

const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
});

async function safeLogSecurityEvent(
    data: Parameters<typeof logSecurityEvent>[0],
) {
    try {
        await logSecurityEvent(data);
    } catch (error) {
        console.error("[forgot-password] Security logging failed:", error);
    }
}

export async function POST(request: NextRequest) {
    const requestMetadata = getSecurityRequestMetadata(request);

    let subjectUuid: string | null = null;
    let resetTokenSaved = false;

    try {
        const body = await request.json().catch(() => null);
        const email = body?.email;

        if (typeof email !== "string" || !email.trim()) {
            await safeLogSecurityEvent({
                event: "password_reset_failed",
                status: "failure",
                severity: "warning",
                ...requestMetadata,
                meta: {
                    reason: "invalid_email",
                },
            });

            return NextResponse.json(
                { error: "Введите email" },
                { status: 400 },
            );
        }

        const trimmedEmail = email.trim().toLowerCase();

        const user = await prisma.users.findFirst({
            where: { email: trimmedEmail },
            select: {
                id: true,
                uuid: true,
            },
        });

        if (!user) {
            // Не раскрываем существование аккаунта.
            // Запрос фиксируется без привязки к пользователю.
            await safeLogSecurityEvent({
                event: "password_reset_requested",
                status: "success",
                severity: "info",
                ...requestMetadata,
                meta: {
                    accountFound: false,
                },
            });

            return NextResponse.json({ success: true });
        }

        subjectUuid = user.uuid;

        const token = crypto.randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + 60 * 60 * 1000);

        await prisma.users.update({
            where: { id: user.id },
            data: {
                reset_password_token: token,
                reset_password_expires: expires,
                updated_at: new Date(),
            },
        });

        resetTokenSaved = true;

        const siteUrl =
            process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

        const resetUrl = `${siteUrl}/reset-password?token=${token}`;

        await transporter.sendMail({
            from: `"${process.env.SMTP_FROM_NAME}" <${process.env.SMTP_FROM_EMAIL}>`,
            to: trimmedEmail,
            subject: "Сброс пароля — Motit",
            html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #060b09;">Сброс пароля</h2>
          <p>Вы запросили сброс пароля для аккаунта Motit.</p>
          <p>Перейдите по ссылке, чтобы установить новый пароль:</p>
          <p>
            <a href="${resetUrl}"
               style="display:inline-block;padding:12px 24px;background:#2dd4bf;color:#060b09;text-decoration:none;border-radius:8px;font-weight:bold;">
              Сбросить пароль
            </a>
          </p>
          <p style="color: #666; font-size: 12px;">
            Ссылка действительна 1 час. Если вы не запрашивали сброс — проигнорируйте это письмо.
          </p>
        </div>
      `,
        });

        await safeLogSecurityEvent({
            event: "password_reset_requested",
            status: "success",
            severity: "warning",
            subjectUuid,
            ...requestMetadata,
            meta: {
                accountFound: true,
                emailSent: true,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[api/auth/forgot-password] error:", error);

        // Если письмо не отправилось, аннулируем созданный токен.
        if (subjectUuid && resetTokenSaved) {
            try {
                await prisma.users.update({
                    where: { uuid: subjectUuid },
                    data: {
                        reset_password_token: null,
                        reset_password_expires: null,
                    },
                });
            } catch (cleanupError) {
                console.error(
                    "[forgot-password] Failed to invalidate reset token:",
                    cleanupError,
                );
            }
        }

        await safeLogSecurityEvent({
            event: "password_reset_failed",
            status: "failure",
            severity: "warning",
            subjectUuid,
            ...requestMetadata,
            meta: {
                reason: "request_processing_failed",
            },
        });

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 },
        );
    }
}

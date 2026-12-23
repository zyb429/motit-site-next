export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@generated/prisma";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
    logSecurityEvent,
    getSecurityRequestMetadata,
} from "@/lib/security-log";
import { logActivity } from "@/lib/activity";
import { logger } from "@/lib/logger";

async function requireAdmin() {
    const user = await getCurrentUser();

    if (!user || !user.isAdmin) {
        return null;
    }

    return user;
}

function getRequestId(request: NextRequest) {
    return request.headers.get("x-request-id") ?? randomUUID();
}

async function safeLogActivity(params: Parameters<typeof logActivity>[0]) {
    try {
        await logActivity(params);
    } catch (error) {
        logger.error("api.admin.users.activity_log_failed", {
            requestId: params.requestId ?? null,
            targetType: params.targetType,
            action: params.action,
            error,
        });
    }
}

async function safeLogSecurityEvent(
    params: Parameters<typeof logSecurityEvent>[0],
) {
    try {
        await logSecurityEvent(params);
    } catch (error) {
        logger.error("api.admin.users.security_log_failed", {
            requestId: params.requestId ?? null,
            event: params.event,
            error,
        });
    }
}

export async function GET(request: NextRequest) {
    const requestId = getRequestId(request);
    const admin = await requireAdmin();

    if (!admin) {
        logger.warn("api.admin.users.get.forbidden", {
            requestId,
            reason: "not_admin",
        });

        return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
    }

    try {
        const url = new URL(request.url);
        const q = (url.searchParams.get("q") ?? "").trim();
        const roleFilter = (url.searchParams.get("role") ?? "").trim();

        const where: Prisma.usersWhereInput = {};

        if (q) {
            where.OR = [
                { username: { contains: q } },
                { email: { contains: q } },
                { full_name: { contains: q } },
            ];
        }

        if (roleFilter) {
            where.users_role_lnk = {
                some: {
                    roles: {
                        name: roleFilter,
                    },
                },
            };
        }

        const users = await prisma.users.findMany({
            where,
            orderBy: { created_at: "desc" },
            take: 100,
            include: {
                users_role_lnk: {
                    include: {
                        roles: true,
                    },
                },
            },
        });

        logger.info("api.admin.users.get.success", {
            requestId,
            actorUuid: admin.uuid,
            query: q || null,
            roleFilter: roleFilter || null,
            count: users.length,
        });

        return NextResponse.json({
            data: users.map((u) => {
                const role = u.users_role_lnk?.[0]?.roles ?? null;

                return {
                    id: u.id,
                    documentId: u.document_id ?? null,
                    username: u.username ?? "",
                    email: u.email ?? "",
                    full_name: u.full_name ?? null,
                    phone: u.phone ?? null,
                    blocked: u.blocked ?? false,
                    confirmed: u.confirmed ?? false,
                    createdAt: u.created_at?.toISOString() ?? null,
                    avatar: null,
                    role: role
                        ? {
                              id: role.id,
                              name: role.name ?? "",
                              type: role.type ?? "",
                          }
                        : null,
                };
            }),
        });
    } catch (error) {
        logger.error("api.admin.users.get.error", { requestId, error });

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 },
        );
    }
}

export async function POST(request: NextRequest) {
    const requestId = getRequestId(request);
    const admin = await requireAdmin();

    if (!admin) {
        logger.warn("api.admin.users.post.forbidden", {
            requestId,
            reason: "not_admin",
        });

        return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
    }

    try {
        const body = await request.json();

        const { username, email, password, full_name, phone, roleId } =
            body ?? {};

        // Валидация username.
        if (typeof username !== "string" || username.trim().length < 3) {
            return NextResponse.json(
                { error: "Username должен быть не короче 3 символов" },
                { status: 400 },
            );
        }

        // Валидация email.
        if (
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return NextResponse.json(
                { error: "Некорректный email" },
                { status: 400 },
            );
        }

        // Валидация пароля.
        if (typeof password !== "string" || password.length < 6) {
            return NextResponse.json(
                { error: "Пароль должен быть не короче 6 символов" },
                { status: 400 },
            );
        }

        const trimmedUsername = username.trim();
        const trimmedEmail = email.trim().toLowerCase();

        // Проверка занятости username и email.
        const existing = await prisma.users.findFirst({
            where: {
                OR: [{ username: trimmedUsername }, { email: trimmedEmail }],
            },
        });

        if (existing) {
            const field =
                existing.email === trimmedEmail ? "Email" : "Username";

            logger.warn("api.admin.users.post.conflict", {
                requestId,
                actorUuid: admin.uuid,
                field,
            });

            return NextResponse.json(
                { error: `${field} уже занят` },
                { status: 409 },
            );
        }

        // Проверка роли.
        let roleIdNum: number | null = null;

        if (roleId !== undefined && roleId !== null && roleId !== "") {
            const numericRoleId = Number(roleId);

            if (!Number.isInteger(numericRoleId) || numericRoleId <= 0) {
                return NextResponse.json(
                    { error: "Некорректный ID роли" },
                    { status: 400 },
                );
            }

            const roleExists = await prisma.roles.findUnique({
                where: { id: numericRoleId },
            });

            if (!roleExists) {
                return NextResponse.json(
                    { error: "Роль не найдена" },
                    { status: 400 },
                );
            }

            roleIdNum = numericRoleId;
        }

        // Хеширование пароля.
        const hashedPassword = await bcrypt.hash(password, 10);

        // Создание пользователя.
        const user = await prisma.$transaction(async (tx) => {
            const created = await tx.users.create({
                data: {
                    username: trimmedUsername,
                    email: trimmedEmail,
                    password_hash: hashedPassword,
                    full_name:
                        typeof full_name === "string" && full_name.trim()
                            ? full_name.trim()
                            : null,
                    phone:
                        typeof phone === "string" && phone.trim()
                            ? phone.trim()
                            : null,
                    confirmed: true,
                    blocked: false,
                    created_at: new Date(),
                    updated_at: new Date(),
                },
            });

            if (roleIdNum !== null) {
                await tx.users_role_lnk.create({
                    data: {
                        user_id: created.id,
                        role_id: roleIdNum,
                    },
                });
            }

            return created;
        });

        const role =
            roleIdNum !== null
                ? await prisma.roles.findUnique({
                      where: { id: roleIdNum },
                  })
                : null;

        // История активности: создание пользователя.
        await safeLogActivity({
            actorUuid: admin.uuid,
            targetType: "user",
            targetId: user.id,
            action: "create",
            requestId,
            meta: {
                username: user.username,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                role: role?.name ?? null,
            },
        });

        // Журнал безопасности: создание пользователя.
        await safeLogSecurityEvent({
            actorUuid: admin.uuid,
            subjectUuid: user.uuid,
            event: "user_created",
            status: "success",
            severity: "warning",
            ...getSecurityRequestMetadata(request),
            requestId,
            meta: {
                username: user.username,
                full_name: user.full_name,
                role: role?.name ?? null,
            },
        });

        logger.info("api.admin.users.post.success", {
            requestId,
            actorUuid: admin.uuid,
            createdUserId: user.id,
            username: user.username,
            role: role?.name ?? null,
        });

        return NextResponse.json({
            data: {
                id: user.id,
                documentId: user.document_id ?? null,
                username: user.username ?? "",
                email: user.email ?? "",
                full_name: user.full_name ?? null,
                phone: user.phone ?? null,
                blocked: user.blocked ?? false,
                confirmed: user.confirmed ?? false,
                createdAt: user.created_at?.toISOString() ?? null,
                avatar: null,
                role: role
                    ? {
                          id: role.id,
                          name: role.name ?? "",
                          type: role.type ?? "",
                      }
                    : null,
            },
        });
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            const target = (error.meta?.target as string[] | undefined) ?? [];

            const field = target.includes("email")
                ? "Email"
                : target.includes("username")
                  ? "Username"
                  : "Значение";

            return NextResponse.json(
                { error: `${field} уже занят` },
                { status: 409 },
            );
        }

        logger.error("api.admin.users.post.error", { requestId, error });

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 },
        );
    }
}

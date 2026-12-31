// src/app/api/admin/users/[id]/route.ts
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { Prisma } from "@generated/prisma";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity";
import {
    logSecurityEvent,
    getSecurityRequestMetadata,
} from "@/lib/security-log";
import { logger } from "@/lib/logger";

async function requireAdmin() {
    const user = await getCurrentUser();
    if (!user || !user.isAdmin) return null;
    return user;
}

function getRequestId(request: NextRequest) {
    return request.headers.get("x-request-id") ?? randomUUID();
}

async function safeLogActivity(params: Parameters<typeof logActivity>[0]) {
    try {
        await logActivity(params);
    } catch (error) {
        logger.error("api.admin.users.id.activity_log_failed", {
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
        logger.error("api.admin.users.id.security_log_failed", {
            requestId: params.requestId ?? null,
            event: params.event,
            error,
        });
    }
}

// PATCH /api/admin/users/:id
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const requestId = getRequestId(request);
    const admin = await requireAdmin();

    if (!admin) {
        logger.warn("api.admin.users.id.patch.forbidden", {
            requestId,
            reason: "not_admin",
        });
        return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
    }

    try {
        const { id: rawId } = await params;
        const userId = Number(rawId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return NextResponse.json({ error: "Неверный id" }, { status: 400 });
        }

        const before = await prisma.users.findUnique({
            where: { id: userId },
            include: {
                users_role_lnk: { include: { roles: true } },
            },
        });

        if (!before) {
            return NextResponse.json(
                { error: "Пользователь не найден" },
                { status: 404 },
            );
        }

        const body = await request.json();

        const { roleId, blocked, full_name, phone, username, email, password } =
            body ?? {};

        // 1. Изменение роли
        if (roleId !== undefined) {
            if (admin.id === userId) {
                await safeLogSecurityEvent({
                    actorUuid: admin.uuid,
                    subjectUuid: before.uuid,
                    event: "role_change_denied",
                    status: "denied",
                    severity: "warning",
                    ...getSecurityRequestMetadata(request),
                    requestId,
                    meta: {
                        reason: "self_role_change",
                        username: before.username,
                    },
                });

                return NextResponse.json(
                    { error: "Нельзя изменить свою собственную роль" },
                    { status: 400 },
                );
            }

            const numericRoleId = Number(roleId);

            if (!Number.isInteger(numericRoleId) || numericRoleId <= 0) {
                return NextResponse.json(
                    { error: "Некорректный ID роли" },
                    { status: 400 },
                );
            }

            const newRole = await prisma.roles.findUnique({
                where: { id: numericRoleId },
            });

            if (!newRole) {
                return NextResponse.json(
                    { error: "Роль не найдена" },
                    { status: 400 },
                );
            }

            const oldRole = before.users_role_lnk?.[0]?.roles ?? null;

            if (oldRole?.id !== newRole.id) {
                await prisma.$transaction(async (tx) => {
                    await tx.users_role_lnk.deleteMany({
                        where: { user_id: userId },
                    });
                    await tx.users_role_lnk.create({
                        data: { user_id: userId, role_id: numericRoleId },
                    });
                });
            }

            const updated = await prisma.users.findUnique({
                where: { id: userId },
                include: { users_role_lnk: { include: { roles: true } } },
            });

            const role = updated?.users_role_lnk?.[0]?.roles ?? null;

            if (updated && oldRole?.id !== newRole.id) {
                await safeLogActivity({
                    actorUuid: admin.uuid,
                    targetType: "user",
                    targetId: userId,
                    action: "update",
                    requestId,
                    meta: {
                        username: updated.username,
                        full_name: updated.full_name,
                        changes: [
                            {
                                field: "role",
                                label: "Роль",
                                oldValue: oldRole?.name ?? null,
                                newValue: newRole.name,
                            },
                        ],
                        changedFields: ["role"],
                    },
                });

                await safeLogSecurityEvent({
                    actorUuid: admin.uuid,
                    subjectUuid: updated.uuid,
                    event: "role_changed",
                    status: "success",
                    severity: "warning",
                    ...getSecurityRequestMetadata(request),
                    requestId,
                    meta: {
                        username: updated.username,
                        oldRole: oldRole?.name ?? null,
                        newRole: newRole.name,
                    },
                });
            }

            return NextResponse.json({
                data: {
                    id: updated?.id,
                    username: updated?.username ?? "",
                    email: updated?.email ?? "",
                    full_name: updated?.full_name ?? null,
                    phone: updated?.phone ?? null,
                    blocked: updated?.blocked ?? false,
                    role: role ? { id: role.id, name: role.name ?? "" } : null,
                },
            });
        }

        // 2. Изменение остальных полей
        const data: Prisma.usersUpdateInput = {};
        const changedFields: string[] = [];

        const changes: Array<{
            field: string;
            label: string;
            oldValue: string | null;
            newValue: string | null;
        }> = [];

        if (blocked !== undefined) {
            if (typeof blocked !== "boolean") {
                return NextResponse.json(
                    { error: "Некорректное значение блокировки" },
                    { status: 400 },
                );
            }

            if (admin.id === userId && blocked) {
                await safeLogSecurityEvent({
                    actorUuid: admin.uuid,
                    subjectUuid: before.uuid,
                    event: "user_block_denied",
                    status: "denied",
                    severity: "warning",
                    ...getSecurityRequestMetadata(request),
                    requestId,
                    meta: { reason: "self_block", username: before.username },
                });

                return NextResponse.json(
                    { error: "Нельзя заблокировать самого себя" },
                    { status: 400 },
                );
            }

            if (blocked !== (before.blocked ?? false)) {
                data.blocked = blocked;
                changedFields.push("blocked");
            }
        }

        if (full_name !== undefined) {
            const value =
                typeof full_name === "string" && full_name.trim()
                    ? full_name.trim()
                    : null;

            if (value !== (before.full_name ?? null)) {
                data.full_name = value;
                changedFields.push("full_name");
                changes.push({
                    field: "full_name",
                    label: "ФИО",
                    oldValue: before.full_name ?? null,
                    newValue: value,
                });
            }
        }

        if (phone !== undefined) {
            const value =
                typeof phone === "string" && phone.trim() ? phone.trim() : null;

            if (value !== (before.phone ?? null)) {
                data.phone = value;
                changedFields.push("phone");
                changes.push({
                    field: "phone",
                    label: "Телефон",
                    oldValue: before.phone ?? null,
                    newValue: value,
                });
            }
        }

        if (username !== undefined) {
            const value = String(username).trim();

            if (value.length < 3) {
                return NextResponse.json(
                    { error: "Username должен быть не короче 3 символов" },
                    { status: 400 },
                );
            }

            if (value !== (before.username ?? "")) {
                data.username = value;
                changedFields.push("username");
                changes.push({
                    field: "username",
                    label: "Имя пользователя",
                    oldValue: before.username ?? null,
                    newValue: value,
                });
            }
        }

        if (email !== undefined) {
            const value = String(email).trim().toLowerCase();

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                return NextResponse.json(
                    { error: "Некорректный email" },
                    { status: 400 },
                );
            }

            if (value !== (before.email ?? "")) {
                data.email = value;
                changedFields.push("email");
                changes.push({
                    field: "email",
                    label: "Email",
                    oldValue: before.email ?? null,
                    newValue: value,
                });
            }
        }

        if (password !== undefined) {
            if (typeof password !== "string" || password.length < 6) {
                return NextResponse.json(
                    { error: "Пароль должен быть не короче 6 символов" },
                    { status: 400 },
                );
            }

            data.password_hash = await bcrypt.hash(password, 10);
            changedFields.push("password");
        }

        if (changedFields.length === 0) {
            return NextResponse.json(
                { error: "Нет данных для изменения" },
                { status: 400 },
            );
        }

        data.updated_at = new Date();

        const updated = await prisma.users.update({
            where: { id: userId },
            data,
            include: { users_role_lnk: { include: { roles: true } } },
        });

        const role = updated.users_role_lnk?.[0]?.roles ?? null;

        if (changedFields.includes("blocked")) {
            await safeLogSecurityEvent({
                actorUuid: admin.uuid,
                subjectUuid: updated.uuid,
                event: updated.blocked ? "user_blocked" : "user_unblocked",
                status: "success",
                severity: "warning",
                ...getSecurityRequestMetadata(request),
                requestId,
                meta: { username: updated.username, blocked: updated.blocked },
            });
        }

        if (changedFields.includes("password")) {
            await safeLogSecurityEvent({
                actorUuid: admin.uuid,
                subjectUuid: updated.uuid,
                event: "password_changed_by_admin",
                status: "success",
                severity: "warning",
                ...getSecurityRequestMetadata(request),
                requestId,
                meta: { username: updated.username },
            });
        }

        const profileChangedFields = changedFields.filter(
            (field) => field !== "blocked" && field !== "password",
        );

        if (profileChangedFields.length > 0) {
            await safeLogActivity({
                actorUuid: admin.uuid,
                targetType: "user",
                targetId: userId,
                action: "update",
                requestId,
                meta: {
                    username: updated.username,
                    full_name: updated.full_name,
                    changes,
                    changedFields: profileChangedFields,
                },
            });
        }

        return NextResponse.json({
            data: {
                id: updated.id,
                username: updated.username ?? "",
                email: updated.email ?? "",
                full_name: updated.full_name ?? null,
                phone: updated.phone ?? null,
                blocked: updated.blocked ?? false,
                role: role ? { id: role.id, name: role.name ?? "" } : null,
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

        logger.error("api.admin.users.id.patch.error", {
            requestId,
            userId: (await params).id,
            error,
        });

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 },
        );
    }
}

// DELETE /api/admin/users/:id
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const requestId = getRequestId(request);
    const admin = await requireAdmin();

    if (!admin) {
        return NextResponse.json({ error: "Доступ запрещён" }, { status: 403 });
    }

    try {
        const { id: rawId } = await params;
        const userId = Number(rawId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return NextResponse.json({ error: "Неверный id" }, { status: 400 });
        }

        if (admin.id === userId) {
            await safeLogSecurityEvent({
                actorUuid: admin.uuid,
                event: "user_delete_denied",
                status: "denied",
                severity: "warning",
                ...getSecurityRequestMetadata(request),
                requestId,
                meta: { reason: "self_delete", userId },
            });

            return NextResponse.json(
                { error: "Нельзя удалить самого себя" },
                { status: 400 },
            );
        }

        const targetUser = await prisma.users.findUnique({
            where: { id: userId },
            include: { users_role_lnk: { include: { roles: true } } },
        });

        if (!targetUser) {
            return NextResponse.json(
                { error: "Пользователь не найден" },
                { status: 404 },
            );
        }

        const role = targetUser.users_role_lnk?.[0]?.roles ?? null;

        await prisma.$transaction(async (tx) => {
            await tx.users_role_lnk.deleteMany({ where: { user_id: userId } });
            await tx.users.delete({ where: { id: userId } });
        });

        await safeLogActivity({
            actorUuid: admin.uuid,
            targetType: "user",
            targetId: userId,
            action: "delete",
            requestId,
            meta: {
                username: targetUser.username,
                full_name: targetUser.full_name,
                email: targetUser.email,
                phone: targetUser.phone,
                role: role?.name ?? null,
            },
        });

        await safeLogSecurityEvent({
            actorUuid: admin.uuid,
            event: "user_deleted",
            status: "success",
            severity: "critical",
            ...getSecurityRequestMetadata(request),
            requestId,
            meta: {
                subjectUuid: targetUser.uuid,
                username: targetUser.username,
                full_name: targetUser.full_name,
                role: role?.name ?? null,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        logger.error("api.admin.users.id.delete.error", {
            requestId,
            userId: (await params).id,
            error,
        });

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 },
        );
    }
}


export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { Prisma } from "@generated/prisma";
import bcrypt from "bcryptjs";
import { logActivity } from "@/lib/activity";
import {
  logSecurityEvent,
  getSecurityRequestMetadata,
} from "@/lib/security-log";

async function requireAdmin() {
  const user = await getCurrentUser();

  if (!user || !user.isAdmin) {
    return null;
  }

  return user;
}

async function safeLogActivity(
  params: Parameters<typeof logActivity>[0],
) {
  try {
    await logActivity(params);
  } catch (error) {
    console.error("[api/admin/users/:id] Activity log error:", error);
  }
}

async function safeLogSecurityEvent(
  params: Parameters<typeof logSecurityEvent>[0],
) {
  try {
    await logSecurityEvent(params);
  } catch (error) {
    console.error("[api/admin/users/:id] Security log error:", error);
  }
}

// PATCH /api/admin/users/:id
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await requireAdmin();

  if (!admin) {
    return NextResponse.json(
      { error: "Доступ запрещён" },
      { status: 403 },
    );
  }

  try {
    const { id: rawId } = await params;
    const userId = Number(rawId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Неверный id" },
        { status: 400 },
      );
    }

    const before = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        users_role_lnk: {
          include: {
            roles: true,
          },
        },
      },
    });

    if (!before) {
      return NextResponse.json(
        { error: "Пользователь не найден" },
        { status: 404 },
      );
    }

    const body = await request.json();

    const {
      roleId,
      blocked,
      full_name,
      phone,
      username,
      email,
      password,
    } = body ?? {};

    // ==========================================
    // 1. Изменение роли
    // ==========================================

    if (roleId !== undefined) {
      if (admin.id === userId) {
        await safeLogSecurityEvent({
          actorUuid: admin.uuid,
          subjectUuid: before.uuid,
          event: "role_change_denied",
          status: "denied",
          severity: "warning",
          ...getSecurityRequestMetadata(request),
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
            data: {
              user_id: userId,
              role_id: numericRoleId,
            },
          });
        });
      }

      const updated = await prisma.users.findUnique({
        where: { id: userId },
        include: {
          users_role_lnk: {
            include: {
              roles: true,
            },
          },
        },
      });

      const role = updated?.users_role_lnk?.[0]?.roles ?? null;

      if (updated && oldRole?.id !== newRole.id) {
        await safeLogSecurityEvent({
          actorUuid: admin.uuid,
          subjectUuid: updated.uuid,
          event: "role_changed",
          status: "success",
          severity: "warning",
          ...getSecurityRequestMetadata(request),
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
          role: role
            ? {
                id: role.id,
                name: role.name ?? "",
              }
            : null,
        },
      });
    }

    // ==========================================
    // 2. Изменение остальных полей
    // ==========================================

    const data: Prisma.usersUpdateInput = {};
    const changedFields: string[] = [];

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
          meta: {
            reason: "self_block",
            username: before.username,
          },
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
      }
    }

    if (phone !== undefined) {
      const value =
        typeof phone === "string" && phone.trim()
          ? phone.trim()
          : null;

      if (value !== (before.phone ?? null)) {
        data.phone = value;
        changedFields.push("phone");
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
      include: {
        users_role_lnk: {
          include: {
            roles: true,
          },
        },
      },
    });

    const role = updated.users_role_lnk?.[0]?.roles ?? null;

    // ==========================================
    // 3. Блокировка / разблокировка
    // ==========================================

    if (changedFields.includes("blocked")) {
      await safeLogSecurityEvent({
        actorUuid: admin.uuid,
        subjectUuid: updated.uuid,
        event: updated.blocked ? "user_blocked" : "user_unblocked",
        status: "success",
        severity: "warning",
        ...getSecurityRequestMetadata(request),
        meta: {
          username: updated.username,
          blocked: updated.blocked,
        },
      });
    }

    // ==========================================
    // 4. Изменение пароля
    // ==========================================

    if (changedFields.includes("password")) {
      await safeLogSecurityEvent({
        actorUuid: admin.uuid,
        subjectUuid: updated.uuid,
        event: "password_changed_by_admin",
        status: "success",
        severity: "warning",
        ...getSecurityRequestMetadata(request),
        meta: {
          username: updated.username,
        },
      });
    }

    // ==========================================
    // 5. Изменение обычных данных профиля
    // ==========================================

    const profileChangedFields = changedFields.filter(
      (field) => field !== "blocked" && field !== "password",
    );

    if (profileChangedFields.length > 0) {
      await safeLogActivity({
        actorUuid: admin.uuid,
        targetType: "user",
        targetId: userId,
        action: "update",
        meta: {
          username: updated.username,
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
        role: role
          ? {
              id: role.id,
              name: role.name ?? "",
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

    console.error("[api/admin/users/:id] PATCH error:", error);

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
  const admin = await requireAdmin();

  if (!admin) {
    return NextResponse.json(
      { error: "Доступ запрещён" },
      { status: 403 },
    );
  }

  try {
    const { id: rawId } = await params;
    const userId = Number(rawId);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Неверный id" },
        { status: 400 },
      );
    }

    if (admin.id === userId) {
      await safeLogSecurityEvent({
        actorUuid: admin.uuid,
        event: "user_delete_denied",
        status: "denied",
        severity: "warning",
        ...getSecurityRequestMetadata(request),
        meta: {
          reason: "self_delete",
          userId,
        },
      });

      return NextResponse.json(
        { error: "Нельзя удалить самого себя" },
        { status: 400 },
      );
    }

    // Получаем данные пользователя до удаления.
    const targetUser = await prisma.users.findUnique({
      where: { id: userId },
      include: {
        users_role_lnk: {
          include: {
            roles: true,
          },
        },
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "Пользователь не найден" },
        { status: 404 },
      );
    }

    const role = targetUser.users_role_lnk?.[0]?.roles ?? null;

    // Удаление пользователя и связей.
    await prisma.$transaction(async (tx) => {
      await tx.users_role_lnk.deleteMany({
        where: { user_id: userId },
      });

      await tx.users.delete({
        where: { id: userId },
      });
    });

    // Записываем событие после удаления.
    // subjectUuid не передаём: запись пользователя уже удалена.
    await safeLogSecurityEvent({
      actorUuid: admin.uuid,
      event: "user_deleted",
      status: "success",
      severity: "critical",
      ...getSecurityRequestMetadata(request),
      meta: {
        subjectUuid: targetUser.uuid,
        username: targetUser.username,
        full_name: targetUser.full_name,
        role: role?.name ?? null,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[api/admin/users/:id] DELETE error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 },
    );
  }
}
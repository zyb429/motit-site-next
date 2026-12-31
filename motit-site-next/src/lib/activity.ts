// src/lib/activity.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@generated/prisma";
import { logger } from "@/lib/logger";

export type LogActivityInput = {
    actorUuid?: string | number | null;
    targetType:
        "site" | "post" | "ticket" | "settings" | "user" | "announcement";
    targetId?: string | number | null;
    action: string;
    ticketUuid?: string | number | null;
    requestId?: string | null;
    meta?: Prisma.InputJsonValue | null;
};

function normalizeId(value: string | number | null | undefined) {
    if (value === null || value === undefined) return null;
    const normalized = String(value).trim();
    return normalized.length > 0 ? normalized : null;
}

export async function logActivity({
    actorUuid = null,
    targetType,
    targetId = null,
    action,
    ticketUuid = null,
    requestId = null,
    meta = null,
}: LogActivityInput) {
    const base = {
        requestId: normalizeId(requestId),
        actorUuid: normalizeId(actorUuid),
        targetType,
        targetId: normalizeId(targetId),
        action,
    };

    try {
        const result = await prisma.activity.create({
            data: {
                actor_uuid: normalizeId(actorUuid),
                target_type: targetType,
                target_id: normalizeId(targetId),
                action,
                ticket_uuid: normalizeId(ticketUuid),
                // Если в схеме есть поле request_id — раскомментируйте:
                // request_id: normalizeId(requestId),
                meta: meta ?? Prisma.JsonNull,
            },
            select: { uuid: true, created_at: true },
        });

        logger.info("activity.logged", {
            ...base,
            activityUuid: result.uuid,
            createdAt: result.created_at,
        });

        return result;
    } catch (error) {
        logger.error("activity.log_failed", { ...base, error });
        throw error;
    }
}

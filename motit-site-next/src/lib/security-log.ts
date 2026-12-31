// src/lib/security-log.ts
import { prisma } from "@/lib/prisma";
import { Prisma } from "@generated/prisma";
import { logger } from "@/lib/logger";

export type SecurityLogStatus = "success" | "failure" | "denied" | "blocked";

export type SecurityLogSeverity = "info" | "warning" | "critical";

export type LogSecurityEventInput = {
    actorUuid?: string | number | null;
    subjectUuid?: string | number | null;
    event: string;
    status: SecurityLogStatus;
    severity?: SecurityLogSeverity;
    ipAddress?: string | null;
    userAgent?: string | null;
    requestId?: string | null;
    meta?: Prisma.InputJsonValue | null;
};

function normalizeValue(value: string | number | null | undefined) {
    if (value === null || value === undefined) return null;
    const normalized = String(value).trim();
    return normalized.length > 0 ? normalized : null;
}

export async function logSecurityEvent(data: LogSecurityEventInput) {
    const base = {
        event: data.event,
        status: data.status,
        severity: data.severity ?? "info",
        actorUuid: normalizeValue(data.actorUuid),
        subjectUuid: normalizeValue(data.subjectUuid),
        requestId: normalizeValue(data.requestId),
    };

    logger.info("security_log.attempt", base);

    try {
        const result = await prisma.securityLog.create({
            data: {
                actor_uuid: normalizeValue(data.actorUuid),
                subject_uuid: normalizeValue(data.subjectUuid),
                event: data.event,
                status: data.status,
                severity: data.severity ?? "info",
                ip_address: normalizeValue(data.ipAddress),
                user_agent: normalizeValue(data.userAgent),
                request_id: normalizeValue(data.requestId),
                meta: data.meta ?? Prisma.JsonNull,
            },
            select: { uuid: true, created_at: true },
        });

        logger.info("security_log.saved", {
            ...base,
            uuid: result.uuid,
            createdAt: result.created_at,
        });

        return result;
    } catch (error) {
        logger.error("security_log.failed", { ...base, error });
        throw error;
    }
}

export function getSecurityRequestMetadata(request: Request) {
    const forwardedFor = request.headers.get("x-forwarded-for");

    return {
        ipAddress:
            forwardedFor?.split(",")[0]?.trim() ||
            request.headers.get("x-real-ip") ||
            null,
        userAgent: request.headers.get("user-agent"),
        requestId:
            request.headers.get("x-request-id") ||
            request.headers.get("x-correlation-id"),
    };
}

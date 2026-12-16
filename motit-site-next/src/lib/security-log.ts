
import { prisma } from "@/lib/prisma";
import { Prisma } from "@generated/prisma";

export type SecurityLogStatus =
  | "success"
  | "failure"
  | "denied"
  | "blocked";

export type SecurityLogSeverity =
  | "info"
  | "warning"
  | "critical";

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
  console.info("[SecurityLog] Attempting to save:", {
    event: data.event,
    status: data.status,
    actorUuid: data.actorUuid ?? null,
    subjectUuid: data.subjectUuid ?? null,
  });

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
      select: {
        uuid: true,
        created_at: true,
      },
    });

    console.info("[SecurityLog] Successfully saved:", {
      event: data.event,
      uuid: result.uuid,
      createdAt: result.created_at,
    });

    return result;
  } catch (error) {
    console.error("[SecurityLog] Database insert failed:", {
      event: data.event,
      error,
    });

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
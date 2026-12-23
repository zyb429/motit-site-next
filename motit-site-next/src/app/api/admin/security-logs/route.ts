import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { Prisma } from "@generated/prisma";

const CATEGORY_EVENTS = {
    authentication: ["login_success", "login_failed", "logout"],
    passwords: [
        "password_changed",
        "password_changed_by_admin",
        "password_reset",
        "password_reset_requested",
        "password_reset_failed",
        "password_reset_completed",
    ],
    accounts: [
        "user_created",
        "user_deleted",
        "user_blocked",
        "user_unblocked",
        "account_blocked",
        "account_unblocked",
    ],
    access: [
        "role_changed",
        "access_denied",
        "role_change_denied",
        "user_block_denied",
        "user_delete_denied",
    ],
    sessions: ["session_revoked"],
} as const;

type SecurityLogCategory = keyof typeof CATEGORY_EVENTS;

function parseDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return date;
}

function buildSearchConditions(search: string): Prisma.SecurityLogWhereInput[] {
    const contains = (value: string) => ({
        contains: value,
    });

    return [
        { event: contains(search) },
        { status: contains(search) },
        { severity: contains(search) },
        { ip_address: contains(search) },
        { user_agent: contains(search) },
        { request_id: contains(search) },
        {
            actor: {
                is: {
                    OR: [
                        { full_name: contains(search) },
                        { username: contains(search) },
                    ],
                },
            },
        },
        {
            subject: {
                is: {
                    OR: [
                        { full_name: contains(search) },
                        { username: contains(search) },
                    ],
                },
            },
        },
    ];
}

export async function GET(request: NextRequest) {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { error: "Не авторизован" },
                { status: 401 },
            );
        }

        if (user.role !== "admin") {
            return NextResponse.json(
                { error: "Недостаточно прав" },
                { status: 403 },
            );
        }

        const params = request.nextUrl.searchParams;

        const page = Math.max(Number(params.get("page") ?? 1) || 1, 1);

        const pageSize = Math.min(
            Math.max(Number(params.get("pageSize") ?? 20) || 20, 1),
            100,
        );

        const search = (params.get("search") ?? "").trim().slice(0, 200);

        const category = params.get("category") || undefined;
        const event = params.get("event") || undefined;
        const status = params.get("status") || undefined;
        const severity = params.get("severity") || undefined;
        const actorUuid = params.get("actorUuid") || undefined;
        const subjectUuid = params.get("subjectUuid") || undefined;

        const dateFromValue = params.get("dateFrom");
        const dateToValue = params.get("dateTo");

        const conditions: Prisma.SecurityLogWhereInput[] = [];

        if (category) {
            if (!(category in CATEGORY_EVENTS)) {
                return NextResponse.json(
                    { error: "Неизвестная категория событий" },
                    { status: 400 },
                );
            }

            const categoryEvents =
                CATEGORY_EVENTS[category as SecurityLogCategory];

            conditions.push({
                event: {
                    in: [...categoryEvents],
                },
            });
        }

        if (event) conditions.push({ event });
        if (status) conditions.push({ status });
        if (severity) conditions.push({ severity });
        if (actorUuid) conditions.push({ actor_uuid: actorUuid });
        if (subjectUuid) conditions.push({ subject_uuid: subjectUuid });

        if (search) {
            conditions.push({
                OR: buildSearchConditions(search),
            });
        }

        if (dateFromValue || dateToValue) {
            const dateFrom = dateFromValue ? parseDate(dateFromValue) : null;

            const dateTo = dateToValue ? parseDate(dateToValue) : null;

            if (dateFromValue && !dateFrom) {
                return NextResponse.json(
                    { error: "Некорректная начальная дата" },
                    { status: 400 },
                );
            }

            if (dateToValue && !dateTo) {
                return NextResponse.json(
                    { error: "Некорректная конечная дата" },
                    { status: 400 },
                );
            }

            if (dateFrom && dateTo && dateFrom > dateTo) {
                return NextResponse.json(
                    { error: "Начальная дата не может быть позже конечной" },
                    { status: 400 },
                );
            }

            const createdAt: Prisma.DateTimeFilter<"SecurityLog"> = {};

            if (dateFrom) createdAt.gte = dateFrom;

            if (dateTo) {
                const endExclusive = new Date(dateTo);
                endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
                createdAt.lt = endExclusive;
            }

            conditions.push({ created_at: createdAt });
        }

        const where: Prisma.SecurityLogWhereInput =
            conditions.length > 0 ? { AND: conditions } : {};

        const [items, total] = await Promise.all([
            prisma.securityLog.findMany({
                where,
                orderBy: { created_at: "desc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
                select: {
                    uuid: true,
                    event: true,
                    status: true,
                    severity: true,
                    ip_address: true,
                    user_agent: true,
                    request_id: true,
                    meta: true,
                    created_at: true,
                    actor: {
                        select: {
                            uuid: true,
                            full_name: true,
                            username: true,
                        },
                    },
                    subject: {
                        select: {
                            uuid: true,
                            full_name: true,
                            username: true,
                        },
                    },
                },
            }),
            prisma.securityLog.count({ where }),
        ]);

        return NextResponse.json({
            data: items,
            meta: {
                page,
                pageSize,
                total,
                totalPages: Math.max(1, Math.ceil(total / pageSize)),
            },
        });
    } catch (error) {
        console.error("GET /api/admin/security-logs failed:", error);

        return NextResponse.json(
            { error: "Не удалось загрузить журнал безопасности" },
            { status: 500 },
        );
    }
}

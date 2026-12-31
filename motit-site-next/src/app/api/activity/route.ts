import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import type { Prisma } from "@generated/prisma";

// Преобразование BigInt в строку для JSON.
function serializeBigInt<T>(value: T): T {
    return JSON.parse(
        JSON.stringify(value, (_, v) =>
            typeof v === "bigint" ? v.toString() : v,
        ),
    ) as T;
}

// Строгая проверка даты в формате YYYY-MM-DD.
function parseDate(value: string): Date | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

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

// Экранирование специальных символов LIKE.
// Пользовательский поиск должен воспринимать %, _ и ! как обычные символы.
function escapeLike(value: string): string {
    return value.replace(/[!%_]/g, "!$&");
}

// Поиск по содержимому JSON meta.
// Используется параметризованный SQL, совместимый с MariaDB/MySQL.
async function findActivityIdsByMeta(search: string): Promise<bigint[]> {
    const pattern = `%${escapeLike(search)}%`;

    const rows = await prisma.$queryRaw<Array<{ id: bigint }>>`
        SELECT id
        FROM Activity
        WHERE meta IS NOT NULL
          AND CAST(meta AS CHAR) LIKE ${pattern} ESCAPE '!'
    `;

    return rows.map((row) => row.id);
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

        const url = new URL(request.url);

        const page = Math.max(
            Number(url.searchParams.get("page") ?? 1) || 1,
            1,
        );

        const pageSize = Math.min(
            Math.max(Number(url.searchParams.get("pageSize") ?? 20) || 20, 1),
            100,
        );

        const targetType = url.searchParams.get("targetType") ?? undefined;
        const action = url.searchParams.get("action") ?? undefined;
        const actorUuid = url.searchParams.get("actorUuid") ?? undefined;

        const search = (url.searchParams.get("search") ?? "")
            .trim()
            .slice(0, 200);

        const dateFromValue = url.searchParams.get("dateFrom");
        const dateToValue = url.searchParams.get("dateTo");

        const conditions: Prisma.ActivityWhereInput[] = [];

        if (targetType) {
            conditions.push({ target_type: targetType });
        }

        if (action) {
            conditions.push({ action });
        }

        if (actorUuid) {
            conditions.push({ actor_uuid: actorUuid });
        }

        // Поиск по текстовым полям и JSON meta.
        if (search) {
            const metaIds = await findActivityIdsByMeta(search);

            const searchConditions: Prisma.ActivityWhereInput[] = [
                { uuid: { contains: search } },
                { actor_uuid: { contains: search } },
                { target_type: { contains: search } },
                { target_id: { contains: search } },
                { action: { contains: search } },
                { ticket_uuid: { contains: search } },
                {
                    actor: {
                        is: {
                            OR: [
                                { full_name: { contains: search } },
                                { username: { contains: search } },
                            ],
                        },
                    },
                },
            ];

            // Добавляем записи, в JSON meta которых найдено совпадение.
            if (metaIds.length > 0) {
                searchConditions.push({
                    id: {
                        in: metaIds,
                    },
                });
            }

            conditions.push({
                OR: searchConditions,
            });
        }

        // Фильтрация по диапазону дат.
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
                    {
                        error: "Начальная дата не может быть позже конечной",
                    },
                    { status: 400 },
                );
            }

            const createdAt: Prisma.DateTimeFilter<"Activity"> = {};

            if (dateFrom) {
                createdAt.gte = dateFrom;
            }

            if (dateTo) {
                // Исключительная верхняя граница:
                // включаем весь выбранный конечный день.
                const endExclusive = new Date(dateTo);
                endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

                createdAt.lt = endExclusive;
            }

            conditions.push({ created_at: createdAt });
        }

        // Ограничения доступа для клиентской роли.
        if (user.role === "client") {
            conditions.push({
                OR: [
                    { NOT: { action: "comment" } },
                    {
                        action: "comment",
                        meta: {
                            path: "$.isInternal",
                            equals: false,
                        },
                    },
                ],
            });
        }

        const where: Prisma.ActivityWhereInput =
            conditions.length > 0 ? { AND: conditions } : {};

        const [items, total] = await Promise.all([
            prisma.activity.findMany({
                where,
                orderBy: { created_at: "desc" },
                skip: (page - 1) * pageSize,
                take: pageSize,
                include: {
                    actor: {
                        select: {
                            uuid: true,
                            full_name: true,
                            username: true,
                        },
                    },
                },
            }),

            prisma.activity.count({ where }),
        ]);

        return NextResponse.json({
            data: serializeBigInt(items),
            meta: {
                page,
                pageSize,
                total,
                totalPages: Math.max(1, Math.ceil(total / pageSize)),
            },
        });
    } catch (error) {
        console.error("GET /api/activity failed:", error);

        return NextResponse.json(
            {
                error:
                    error instanceof Error ? error.message : "Internal error",
            },
            { status: 500 },
        );
    }
}

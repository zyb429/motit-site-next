// src/lib/db/tickets.ts
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { Prisma } from "@generated/prisma";
import { serialize } from "@/lib/serialize";

const ticketInclude = {
    statuses: true,
    priorities: true,
    client: {
        select: {
            id: true,
            uuid: true,
            username: true,
            full_name: true,
            email: true,
            phone: true,
            avatar_url: true,
            client_organizations: {
                select: {
                    is_primary: true,
                    organizations: {
                        select: { uuid: true, name: true, inn: true },
                    },
                },
                orderBy: { is_primary: "desc" as const },
            },
        },
    },
    assignee: {
        select: {
            id: true,
            uuid: true,
            username: true,
            full_name: true,
            avatar_url: true,
        },
    },
    ticket_category: {
        select: { id: true, uuid: true, name: true, slug: true, icon: true },
    },
    organization: {
        select: { id: true, uuid: true, name: true, inn: true },
    },
    attachments: {
        where: { comment_uuid: null },
        include: { files: true },
    },
    _count: {
        select: { ticket_comments: true, attachments: true },
    },
} satisfies Prisma.ticketsInclude;

export type CreatorInfo = {
    id: number;
    uuid: string;
    username: string | null;
    full_name: string | null;
};

async function attachCreators<T extends { created_by_id: number | null }>(
    tickets: T[],
): Promise<(T & { created_by: CreatorInfo | null })[]> {
    const ids = [
        ...new Set(
            tickets
                .map((ticket) => ticket.created_by_id)
                .filter((id): id is number => id !== null),
        ),
    ];

    if (ids.length === 0) {
        return tickets.map((ticket) => ({
            ...ticket,
            created_by: null,
        }));
    }

    const creators = await prisma.users.findMany({
        where: { id: { in: ids } },
        select: {
            id: true,
            uuid: true,
            username: true,
            full_name: true,
        },
    });

    const byId = new Map(creators.map((creator) => [creator.id, creator]));

    return tickets.map((ticket) => ({
        ...ticket,
        created_by:
            ticket.created_by_id !== null
                ? (byId.get(ticket.created_by_id) ?? null)
                : null,
    }));
}

// --------------------------------------------
// Хелперы для отображения клиента и организации
// --------------------------------------------

type ClientWithOrgs = {
    uuid: string;
    full_name: string | null;
    username: string | null;
    client_organizations?: {
        is_primary: boolean | null;
        organizations: {
            uuid: string;
            name: string;
            inn: string | null;
        } | null;
    }[];
} | null;

export function clientLabel(client: ClientWithOrgs): string {
    if (!client) return "—";

    const name = client.full_name || client.username || "—";

    return client.username ? `${name} (@${client.username})` : name;
}

export function clientOrganization(
    client: ClientWithOrgs,
    ticketOrg?: { name: string; inn: string | null } | null,
): string | null {
    if (ticketOrg) {
        return ticketOrg.inn
            ? `${ticketOrg.name} (ИНН ${ticketOrg.inn})`
            : ticketOrg.name;
    }

    if (!client?.client_organizations?.length) return null;

    const primary =
        client.client_organizations.find((item) => item.is_primary) ??
        client.client_organizations[0];

    const organization = primary.organizations;

    if (!organization) return null;

    return organization.inn
        ? `${organization.name} (ИНН ${organization.inn})`
        : organization.name;
}

// --------------------------------------------
// Нормализация фильтров
// --------------------------------------------

function toArray(value?: string | string[]): string[] {
    if (value === undefined) return [];

    return [
        ...new Set(
            (Array.isArray(value) ? value : [value])
                .map((item) => item.trim())
                .filter(Boolean),
        ),
    ];
}

type AssigneeFilter = number | "me" | "unassigned";

// --------------------------------------------
// Список обращений
// --------------------------------------------

export async function listTickets(params: {
    user: { id: number; uuid: string; role: string | null };

    statusCode?: string | string[];
    priorityCode?: string | string[];

    assigneeId?: AssigneeFilter | AssigneeFilter[];

    clientUuid?: string;

    categoryUuid?: string | string[];
    categorySlug?: string;

    segment?: "all" | "clients" | "site" | "internal";

    search?: string;

    sort?: "created" | "updated" | "priority" | "deadline";
    dir?: "asc" | "desc";

    page?: number;
    pageSize?: number;
}) {
    const {
        user,
        statusCode,
        priorityCode,
        assigneeId,
        clientUuid,
        categoryUuid,
        categorySlug,
        segment = "all",
        search,
        sort = "updated",
        dir = "desc",
    } = params;

    // Безопасная нормализация пагинации.
    const requestedPage = params.page ?? 1;
    const requestedPageSize = params.pageSize ?? 20;

    const pageSize = Number.isSafeInteger(requestedPageSize)
        ? Math.min(100, Math.max(1, requestedPageSize))
        : 20;

    // Ограничиваем skip безопасным диапазоном.
    const maxPage = Math.floor(2_147_483_647 / pageSize) + 1;

    const page = Number.isSafeInteger(requestedPage)
        ? Math.min(maxPage, Math.max(1, requestedPage))
        : 1;

    const isAgent = user.role === "admin" || user.role === "worker";

    const statusCodes = toArray(statusCode);
    const priorityCodes = toArray(priorityCode);
    const categoryUuids = toArray(categoryUuid);

    const rawAssigneeValues: AssigneeFilter[] = Array.isArray(assigneeId)
        ? assigneeId
        : assigneeId !== undefined
          ? [assigneeId]
          : [];

    const assigneeValues = [
        ...new Set(
            rawAssigneeValues.filter(
                (value): value is AssigneeFilter =>
                    value === "me" ||
                    value === "unassigned" ||
                    (typeof value === "number" &&
                        Number.isSafeInteger(value) &&
                        value > 0),
            ),
        ),
    ];

    const andConditions: Prisma.ticketsWhereInput[] = [];

    // Множественный выбор статусов.
    if (statusCodes.length > 0) {
        andConditions.push({
            statuses: {
                code: { in: statusCodes },
            },
        });
    }

    // Множественный выбор приоритетов.
    if (priorityCodes.length > 0) {
        andConditions.push({
            priorities: {
                code: { in: priorityCodes },
            },
        });
    }

    // Множественный выбор категорий.
    if (categoryUuids.length > 0) {
        andConditions.push({
            category_uuid: { in: categoryUuids },
        });
    } else if (categorySlug) {
        andConditions.push({
            ticket_category: { slug: categorySlug },
        });
    }

    // Множественный выбор исполнителей.
    if (assigneeValues.length > 0) {
        const assigneeConditions: Prisma.ticketsWhereInput[] = [];

        const selectedIds = assigneeValues.filter(
            (value): value is number => typeof value === "number",
        );

        if (selectedIds.length > 0) {
            assigneeConditions.push({
                assignee: {
                    id: { in: selectedIds },
                },
            });
        }

        if (assigneeValues.includes("me")) {
            assigneeConditions.push({
                assigned_to_uuid: user.uuid,
            });
        }

        if (assigneeValues.includes("unassigned")) {
            assigneeConditions.push({
                assigned_to_uuid: null,
            });
        }

        if (assigneeConditions.length === 1) {
            andConditions.push(assigneeConditions[0]);
        } else if (assigneeConditions.length > 1) {
            andConditions.push({
                OR: assigneeConditions,
            });
        }
    }

    // Сегментация обращений.
    if (isAgent && segment !== "all") {
        const staffUuids = await getStaffUuids();

        if (segment === "site") {
            andConditions.push({
                client_uuid: null,
                OR: [
                    { contact_email: { not: null } },
                    { contact_name: { not: null } },
                ],
            });
        }

        if (segment === "clients") {
            andConditions.push({
                client_uuid: {
                    not: null,
                    notIn: staffUuids,
                },
            });
        }

        if (segment === "internal") {
            andConditions.push({
                client_uuid: {
                    in: staffUuids,
                },
            });
        }
    }

    // Поиск. Отдельное условие в AND — не перезаписывает OR сегмента.
    const normalizedSearch = search?.trim();

    if (normalizedSearch) {
        andConditions.push({
            OR: [
                { title: { contains: normalizedSearch } },
                { description: { contains: normalizedSearch } },
                { contact_name: { contains: normalizedSearch } },
                { contact_email: { contains: normalizedSearch } },
            ],
        });
    }

    // Ограничения доступа.
    const where: Prisma.ticketsWhereInput = {
        ...(isAgent
            ? clientUuid
                ? { client_uuid: clientUuid }
                : {}
            : { client_uuid: user.uuid }),
        ...(andConditions.length > 0
            ? { AND: andConditions }
            : {}),
    };

    // Безопасная сортировка.
    const safeSort =
        sort === "created" ||
        sort === "priority" ||
        sort === "deadline"
            ? sort
            : "updated";

    const safeDir = dir === "asc" ? "asc" : "desc";

    const orderBy: Prisma.ticketsOrderByWithRelationInput =
        safeSort === "created"
            ? { created_at: safeDir }
            : safeSort === "priority"
              ? { priorities: { level: safeDir } }
              : safeSort === "deadline"
                ? { deadline_at: safeDir }
                : { updated_at: safeDir };

    const [items, total] = await prisma.$transaction([
        prisma.tickets.findMany({
            where,
            include: ticketInclude,
            orderBy,
            skip: (page - 1) * pageSize,
            take: pageSize,
        }),
        prisma.tickets.count({ where }),
    ]);

    // Счётчики статусов оставлены для совместимости
    // с существующими страницами.
    const byStatus = await prisma.tickets.groupBy({
        by: ["status_uuid"],
        where: isAgent ? {} : { client_uuid: user.uuid },
        orderBy: { status_uuid: "asc" },
        _count: { _all: true },
    });

    const statuses = await prisma.statuses.findMany({
        select: {
            uuid: true,
            code: true,
            name: true,
        },
    });

    const statusByUuid = new Map(
        statuses.map((status) => [status.uuid, status]),
    );

    const statusCounts: Record<string, number> = {};

    for (const row of byStatus) {
        const code = row.status_uuid
            ? statusByUuid.get(row.status_uuid)?.code
            : null;

        if (code) {
            statusCounts[code] = row._count._all ?? 0;
        }
    }

    const itemsWithCreators = await attachCreators(items);

    return serialize({
        items: itemsWithCreators,
        total,
        statusCounts,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
    });
}

// --------------------------------------------
// Один тикет
// --------------------------------------------

export async function getTicket(
    uuid: string,
    user: { id: number; uuid: string; role: string | null },
) {
    const isAgent = user.role === "admin" || user.role === "worker";

    const ticket = await prisma.tickets.findFirst({
        where: isAgent
            ? { uuid }
            : { uuid, client_uuid: user.uuid },
        include: {
            ...ticketInclude,
            chat: {
                select: { uuid: true },
            },
            ticket_comments: {
                where: isAgent ? {} : { is_internal: false },
                include: {
                    users: {
                        select: {
                            id: true,
                            uuid: true,
                            username: true,
                            full_name: true,
                            avatar_url: true,
                        },
                    },
                    attachments: {
                        include: { files: true },
                    },
                },
                orderBy: { created_at: "asc" },
            },
        },
    });

    if (!ticket) return null;

    const [withCreator] = await attachCreators([ticket]);

    return serialize(withCreator);
}

// --------------------------------------------
// Создание обращения
// --------------------------------------------

export async function createTicket(params: {
    title: string;
    description?: string;
    clientUuid: string;
    createdById?: number;
    createdByUuid?: string;
    priorityCode?: string;
    categoryUuid?: string | null;
    assignedToUuid?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string | null;
    organizationUuid?: string | null;
    attachmentFileIds?: number[];
}) {
    const {
        title,
        description,
        clientUuid,
        createdById,
        createdByUuid,
        priorityCode = "NORMAL",
        categoryUuid,
        assignedToUuid,
        contactName,
        contactEmail,
        contactPhone,
        organizationUuid,
        attachmentFileIds,
    } = params;

    const [status, priority] = await Promise.all([
        prisma.statuses.findFirst({
            where: { code: "OPEN" },
        }),
        prisma.priorities.findFirst({
            where: { code: priorityCode },
        }),
    ]);

    if (!status) {
        throw new Error("Status OPEN not found");
    }

    return prisma.$transaction(async (tx) => {
        const created = await tx.tickets.create({
            data: {
                uuid: randomUUID(),
                title,
                description,
                client_uuid: clientUuid,
                created_by_id: createdById ?? null,
                status_uuid: status.uuid,
                priority_uuid: priority?.uuid ?? null,
                category_uuid: categoryUuid ?? null,
                assigned_to_uuid: assignedToUuid ?? null,
                contact_name: contactName ?? null,
                contact_email: contactEmail ?? null,
                contact_phone: contactPhone ?? null,
                organization_uuid: organizationUuid ?? null,
                created_at: new Date(),
                updated_at: new Date(),
                attachments: attachmentFileIds?.length
                    ? {
                          create: attachmentFileIds.map((fileId) => ({
                              uuid: randomUUID(),
                              file_id: fileId,
                              created_at: new Date(),
                          })),
                      }
                    : undefined,
            },
            include: ticketInclude,
        });

        await tx.ticket_status_history.create({
            data: {
                ticket_uuid: created.uuid,
                status_uuid: status.uuid,
                old_status_uuid: null,
                changed_by_uuid: createdByUuid ?? clientUuid,
            },
        });

        const chat = await tx.chats.create({
            data: {
                uuid: randomUUID(),
                kind: "ticket",
                ticket_uuid: created.uuid,
                created_by_uuid: createdByUuid ?? clientUuid,
                name: created.title,
                created_at: new Date(),
                updated_at: new Date(),
            },
        });

        const memberUuids = new Set<string>([clientUuid]);

        if (assignedToUuid) {
            memberUuids.add(assignedToUuid);
        }

        await tx.chat_members.createMany({
            data: [...memberUuids].map((uuid) => ({
                uuid: randomUUID(),
                chat_uuid: chat.uuid,
                user_uuid: uuid,
                role: uuid === clientUuid ? "owner" : "member",
            })),
        });

        return serialize(created);
    });
}

// --------------------------------------------
// Комментарий
// --------------------------------------------

export async function addComment(params: {
    ticketUuid: string;
    userUuid: string;
    content: string;
    isInternal?: boolean;
    attachmentFileIds?: number[];
}) {
    const {
        ticketUuid,
        userUuid,
        content,
        isInternal,
        attachmentFileIds,
    } = params;

    return prisma.$transaction(async (tx) => {
        const comment = await tx.ticket_comments.create({
            data: {
                uuid: randomUUID(),
                ticket_uuid: ticketUuid,
                user_uuid: userUuid,
                content,
                is_internal: !!isInternal,
                created_at: new Date(),
                updated_at: new Date(),
                attachments: attachmentFileIds?.length
                    ? {
                          create: attachmentFileIds.map((fileId) => ({
                              uuid: randomUUID(),
                              ticket_uuid: ticketUuid,
                              file_id: fileId,
                              created_at: new Date(),
                          })),
                      }
                    : undefined,
            },
            include: {
                users: {
                    select: {
                        id: true,
                        uuid: true,
                        username: true,
                        full_name: true,
                        avatar_url: true,
                    },
                },
                attachments: {
                    include: { files: true },
                },
            },
        });

        await tx.tickets.update({
            where: { uuid: ticketUuid },
            data: { updated_at: new Date() },
        });

        return serialize(comment);
    });
}

// --------------------------------------------
// Смена статуса
// --------------------------------------------

export async function changeStatus(params: {
    ticketUuid: string;
    statusCode: string;
    changedByUuid: string;
}) {
    const { ticketUuid, statusCode, changedByUuid } = params;

    const status = await prisma.statuses.findFirstOrThrow({
        where: { code: statusCode },
    });

    return prisma.$transaction(async (tx) => {
        const current = await tx.tickets.findUnique({
            where: { uuid: ticketUuid },
            select: { status_uuid: true },
        });

        const updated = await tx.tickets.update({
            where: { uuid: ticketUuid },
            data: {
                status_uuid: status.uuid,
                resolved_at: status.is_final ? new Date() : null,
                updated_at: new Date(),
            },
            include: ticketInclude,
        });

        if (current?.status_uuid !== status.uuid) {
            await tx.ticket_status_history.create({
                data: {
                    ticket_uuid: ticketUuid,
                    status_uuid: status.uuid,
                    old_status_uuid: current?.status_uuid ?? null,
                    changed_by_uuid: changedByUuid,
                },
            });

            const ticketChat = await tx.chats.findUnique({
                where: { ticket_uuid: ticketUuid },
                select: { uuid: true },
            });

            if (ticketChat) {
                let oldStatusName = "—";

                if (current?.status_uuid) {
                    const oldStatus = await tx.statuses.findUnique({
                        where: { uuid: current.status_uuid },
                        select: { name: true },
                    });

                    oldStatusName = oldStatus?.name ?? "—";
                }

                const now = new Date();

                await tx.chat_messages.create({
                    data: {
                        uuid: randomUUID(),
                        chat_uuid: ticketChat.uuid,
                        user_uuid: null,
                        kind: "status_change",
                        content: `Статус изменён: ${oldStatusName} → ${status.name}`,
                        created_at: now,
                    },
                });

                await tx.chats.update({
                    where: { uuid: ticketChat.uuid },
                    data: {
                        last_message_at: now,
                        updated_at: now,
                    },
                });
            }
        }

        return serialize(updated);
    });
}

// --------------------------------------------
// Назначение исполнителя
// --------------------------------------------

export async function assignTicket(params: {
    ticketUuid: string;
    assigneeUuid: string | null;
}) {
    const { ticketUuid, assigneeUuid } = params;

    return prisma.$transaction(async (tx) => {
        const updated = await tx.tickets.update({
            where: { uuid: ticketUuid },
            data: {
                assigned_to_uuid: assigneeUuid,
                updated_at: new Date(),
            },
            include: ticketInclude,
        });

        const ticketChat = await tx.chats.findUnique({
            where: { ticket_uuid: ticketUuid },
            select: { uuid: true },
        });

        if (ticketChat && assigneeUuid) {
            const existing = await tx.chat_members.findUnique({
                where: {
                    chat_uuid_user_uuid: {
                        chat_uuid: ticketChat.uuid,
                        user_uuid: assigneeUuid,
                    },
                },
            });

            if (!existing) {
                await tx.chat_members.create({
                    data: {
                        uuid: randomUUID(),
                        chat_uuid: ticketChat.uuid,
                        user_uuid: assigneeUuid,
                        role: "member",
                    },
                });
            }
        }

        return serialize(updated);
    });
}

// --------------------------------------------
// Смена приоритета
// --------------------------------------------

export async function changePriority(params: {
    ticketUuid: string;
    priorityCode: string;
}) {
    const { ticketUuid, priorityCode } = params;

    const priority = await prisma.priorities.findFirstOrThrow({
        where: { code: priorityCode },
    });

    return serialize(
        await prisma.tickets.update({
            where: { uuid: ticketUuid },
            data: {
                priority_uuid: priority.uuid,
                updated_at: new Date(),
            },
            include: ticketInclude,
        }),
    );
}

// --------------------------------------------
// Справочники
// --------------------------------------------

export async function listStatuses() {
    return serialize(
        await prisma.statuses.findMany({
            orderBy: { sort_order: "asc" },
        }),
    );
}

export async function listPriorities() {
    return serialize(
        await prisma.priorities.findMany({
            orderBy: { level: "asc" },
        }),
    );
}

// --------------------------------------------
// Сводка
// --------------------------------------------

export async function getTicketStats() {
    const rows = await prisma.$queryRaw<
        {
            total: bigint;
            open: bigint | null;
            overdue: bigint | null;
            unassigned: bigint | null;
        }[]
    >`
        SELECT
            COUNT(*) AS total,
            SUM(
                CASE
                    WHEN s.code IN ('OPEN', 'IN_PROGRESS', 'WAITING_CLIENT')
                    THEN 1 ELSE 0
                END
            ) AS open,
            SUM(
                CASE
                    WHEN t.deadline_at IS NOT NULL
                        AND t.deadline_at < NOW()
                        AND s.is_final = 0
                    THEN 1 ELSE 0
                END
            ) AS overdue,
            SUM(
                CASE
                    WHEN t.assigned_to_uuid IS NULL AND s.is_final = 0
                    THEN 1 ELSE 0
                END
            ) AS unassigned
        FROM tickets t
        JOIN statuses s ON s.uuid = t.status_uuid
    `;

    const result = rows[0];

    return {
        total: Number(result?.total ?? 0),
        open: Number(result?.open ?? 0),
        overdue: Number(result?.overdue ?? 0),
        unassigned: Number(result?.unassigned ?? 0),
    };
}

// --------------------------------------------
// Сегментация: сотрудники
// --------------------------------------------

let staffUuidsCache: {
    uuids: string[];
    at: number;
} | null = null;

const STAFF_CACHE_TTL = 60_000;

export async function getStaffUuids(): Promise<string[]> {
    const now = Date.now();

    if (
        staffUuidsCache &&
        now - staffUuidsCache.at < STAFF_CACHE_TTL
    ) {
        return [...staffUuidsCache.uuids];
    }

    const users = await prisma.users.findMany({
        where: {
            users_role_lnk: {
                some: {
                    roles: {
                        name: { in: ["admin", "worker"] },
                    },
                },
            },
            blocked: false,
        },
        select: {
            uuid: true,
        },
    });

    const uuids = users.map((user) => user.uuid);

    staffUuidsCache = {
        uuids,
        at: Date.now(),
    };

    return [...uuids];
}

// --------------------------------------------
// Сегментация: счётчики
// --------------------------------------------

export async function getSegmentCounts(user: {
    id: number;
    uuid: string;
    role: string | null;
}) {
    const isAgent = user.role === "admin" || user.role === "worker";

    if (!isAgent) {
        return {
            all: 0,
            clients: 0,
            site: 0,
            internal: 0,
        };
    }

    const staffUuids = await getStaffUuids();

    const [all, site, clients, internal] = await Promise.all([
        prisma.tickets.count(),

        prisma.tickets.count({
            where: {
                client_uuid: null,
                OR: [
                    { contact_email: { not: null } },
                    { contact_name: { not: null } },
                ],
            },
        }),

        prisma.tickets.count({
            where: {
                client_uuid: {
                    not: null,
                    notIn: staffUuids,
                },
            },
        }),

        prisma.tickets.count({
            where: {
                client_uuid: {
                    in: staffUuids,
                },
            },
        }),
    ]);

    return {
        all,
        clients,
        site,
        internal,
    };
}

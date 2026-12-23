// src/lib/db/testimonials.ts
import type { Data } from "@puckeditor/core";
import { prisma } from "@/lib/prisma";

const TESTIMONIALS_TYPE = "Testimonials";

type TestimonialItemData = {
    id?: string;
    clientUuid?: string;
    name?: string;
    avatar?: string | null;
};

export type TestimonialClientInfo = {
    name: string;
    avatar: string | null;
};

function getTestimonialItems(data: Data): TestimonialItemData[] {
    return (data.content ?? [])
        .filter((block) => block.type === TESTIMONIALS_TYPE)
        .flatMap(
            (block) =>
                (block.props as { items?: TestimonialItemData[] }).items ?? [],
        );
}

/**
 * Пересобирает связки "отзыв → аккаунт заказчика" по данным Puck-документа главной.
 * Связки на несуществующих пользователей пропускаются, связки удалённых отзывов очищаются.
 */
export async function syncTestimonialClients(data: Data) {
    const links = new Map<string, string>();
    for (const item of getTestimonialItems(data)) {
        if (item.id && item.clientUuid) links.set(item.id, item.clientUuid);
    }

    const uuids = [...new Set(links.values())];
    const existing = uuids.length
        ? await prisma.users.findMany({
              where: { uuid: { in: uuids } },
              select: { uuid: true },
          })
        : [];
    const validUuids = new Set(existing.map((u) => u.uuid));
    const rows = [...links].filter(([, uuid]) => validUuids.has(uuid));

    await prisma.$transaction([
        prisma.testimonial_clients.deleteMany({
            where: { testimonial_key: { notIn: rows.map(([key]) => key) } },
        }),
        ...rows.map(([key, clientUuid]) =>
            prisma.testimonial_clients.upsert({
                where: { testimonial_key: key },
                create: { testimonial_key: key, client_user_uuid: clientUuid },
                update: { client_user_uuid: clientUuid },
            }),
        ),
    ]);
}

export async function getTestimonialClients(): Promise<
    Map<string, TestimonialClientInfo>
> {
    const rows = await prisma.testimonial_clients.findMany({
        include: {
            user: {
                select: { full_name: true, username: true, avatar_url: true },
            },
        },
    });
    return new Map(
        rows.map((row) => [
            row.testimonial_key,
            {
                name: row.user.full_name || row.user.username || "",
                avatar: row.user.avatar_url,
            },
        ]),
    );
}

/** Подменяет имя и аватар привязанных отзывов актуальными данными аккаунта из БД. */
export function applyTestimonialClients(
    data: Data,
    clients: Map<string, TestimonialClientInfo>,
): Data {
    if (!clients.size || !data?.content?.length) return data;

    return {
        ...data,
        content: data.content.map((block) => {
            if (block.type !== TESTIMONIALS_TYPE) return block;

            const props = block.props as { items?: TestimonialItemData[] };
            const items = (props.items ?? []).map((item) => {
                const client = item.id ? clients.get(item.id) : undefined;
                if (!client?.name) return item;
                return {
                    ...item,
                    name: client.name,
                    avatar: client.avatar || item.avatar,
                };
            });

            return { ...block, props: { ...props, items } };
        }),
    };
}

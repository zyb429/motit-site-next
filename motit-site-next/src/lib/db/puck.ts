// src/lib/db/puck.ts
import type { Data } from "@puckeditor/core";
import type { Prisma } from "@generated/prisma";
import { prisma } from "@/lib/prisma";
import { syncTestimonialClients } from "@/lib/db/testimonials";

const EMPTY: Data = { content: [], root: { props: {} }, zones: {} };
const MAX_PUCK_VERSIONS = 50;

export const PUCK_KEYS = ["puck_header", "puck_footer", "puck_home"] as const;
export type PuckKey = (typeof PUCK_KEYS)[number];

export function isPuckKey(value: string): value is PuckKey {
    return (PUCK_KEYS as readonly string[]).includes(value);
}

export async function getPuckDoc(key: string): Promise<Data> {
    const row = await prisma.globalSettings.findUnique({ where: { key } });
    if (!row?.value) return EMPTY;
    const v = row.value as Partial<Data> | null;
    if (!Array.isArray(v?.content)) return EMPTY;
    return {
        content: v.content,
        root: v.root ?? { props: {} },
        zones: v.zones ?? {},
    };
}

export async function savePuckDoc(
    key: string,
    data: Data,
    updatedById?: number | null,
) {
    const previous = await prisma.globalSettings.findUnique({
        where: { key },
        select: { value: true },
    });
    if (previous?.value) {
        await snapshotPuckDoc(key, previous.value, updatedById ?? null);
    }

    const saved = await prisma.globalSettings.upsert({
        where: { key },
        create: {
            key,
            value: data as unknown as Prisma.InputJsonValue,
            updated_by_id: updatedById ?? null,
        },
        update: {
            value: data as unknown as Prisma.InputJsonValue,
            updated_by_id: updatedById ?? null,
        },
    });
    if (key === "puck_home") await syncTestimonialClients(data);
    return saved;
}

async function snapshotPuckDoc(
    key: string,
    value: unknown,
    userId: number | null,
) {
    await prisma.puckVersion.create({
        data: {
            puck_key: key,
            data: value as Prisma.InputJsonValue,
            created_by_id: userId,
        },
    });

    const old = await prisma.puckVersion.findMany({
        where: { puck_key: key },
        orderBy: { created_at: "desc" },
        skip: MAX_PUCK_VERSIONS,
        select: { id: true },
    });
    if (old.length > 0) {
        await prisma.puckVersion.deleteMany({
            where: { id: { in: old.map((v) => v.id) } },
        });
    }
}

export async function listPuckVersions(key: PuckKey) {
    return prisma.puckVersion.findMany({
        where: { puck_key: key },
        orderBy: { created_at: "desc" },
        select: {
            id: true,
            created_at: true,
            created_by: {
                select: { id: true, full_name: true, username: true },
            },
        },
    });
}

export async function getPuckVersion(key: PuckKey, versionId: number) {
    return prisma.puckVersion.findFirst({
        where: { id: versionId, puck_key: key },
        select: {
            id: true,
            created_at: true,
            data: true,
            created_by: {
                select: { id: true, full_name: true, username: true },
            },
        },
    });
}

/** Откат без записи в историю, как у постов: текущее состояние перезаписывается. */
export async function rollbackPuckVersion(key: PuckKey, versionId: number) {
    const version = await prisma.puckVersion.findFirst({
        where: { id: versionId, puck_key: key },
        select: { data: true },
    });
    if (!version) return null;

    await prisma.globalSettings.update({
        where: { key },
        data: { value: version.data as Prisma.InputJsonValue },
    });
    if (key === "puck_home") {
        await syncTestimonialClients(version.data as unknown as Data);
    }
    return true;
}

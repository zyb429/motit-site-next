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

    const value = row.value as Partial<Data> | null;
    if (!Array.isArray(value?.content)) return EMPTY;

    return {
        content: value.content,
        root: value.root ?? { props: {} },
        zones: value.zones ?? {},
    };
}

async function snapshotPuckDoc(
    tx: Prisma.TransactionClient,
    key: PuckKey,
    value: Prisma.InputJsonValue,
    userId: number | null,
) {
    await tx.puckVersion.create({
        data: {
            puck_key: key,
            data: value,
            created_by_id: userId,
        },
    });

    const oldVersions = await tx.puckVersion.findMany({
        where: { puck_key: key },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: MAX_PUCK_VERSIONS,
        select: { id: true },
    });

    if (oldVersions.length > 0) {
        await tx.puckVersion.deleteMany({
            where: {
                id: { in: oldVersions.map((version) => version.id) },
            },
        });
    }
}

/**
 * Публикация с сохранением предыдущего состояния.
 * Snapshot и запись документа выполняются атомарно.
 */
export async function savePuckDoc(
    key: PuckKey,
    data: Data,
    updatedById?: number | null,
) {
    const saved = await prisma.$transaction(async (tx) => {
        const previous = await tx.globalSettings.findUnique({
            where: { key },
            select: { value: true },
        });

        if (previous?.value) {
            await snapshotPuckDoc(
                tx,
                key,
                previous.value as Prisma.InputJsonValue,
                updatedById ?? null,
            );
        }

        return tx.globalSettings.upsert({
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
    });

    if (key === "puck_home") {
        await syncTestimonialClients(data);
    }

    return saved;
}

export async function listPuckVersions(key: PuckKey) {
    return prisma.puckVersion.findMany({
        where: { puck_key: key },
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        select: {
            id: true,
            created_at: true,
            created_by: {
                select: {
                    id: true,
                    full_name: true,
                    username: true,
                },
            },
        },
    });
}

export async function getPuckVersion(key: PuckKey, versionId: number) {
    return prisma.puckVersion.findFirst({
        where: {
            id: versionId,
            puck_key: key,
        },
        select: {
            id: true,
            created_at: true,
            data: true,
            created_by: {
                select: {
                    id: true,
                    full_name: true,
                    username: true,
                },
            },
        },
    });
}

/**
 * Откат с сохранением текущего опубликованного состояния.
 */
export async function rollbackPuckVersion(
    key: PuckKey,
    versionId: number,
    updatedById?: number | null,
) {
    const restoredData = await prisma.$transaction(async (tx) => {
        const version = await tx.puckVersion.findFirst({
            where: {
                id: versionId,
                puck_key: key,
            },
            select: { data: true },
        });

        if (!version) return null;

        const current = await tx.globalSettings.findUnique({
            where: { key },
            select: { value: true },
        });

        if (current?.value) {
            await snapshotPuckDoc(
                tx,
                key,
                current.value as Prisma.InputJsonValue,
                updatedById ?? null,
            );
        }

        await tx.globalSettings.upsert({
            where: { key },
            create: {
                key,
                value: version.data as Prisma.InputJsonValue,
                updated_by_id: updatedById ?? null,
            },
            update: {
                value: version.data as Prisma.InputJsonValue,
                updated_by_id: updatedById ?? null,
            },
        });

        return version.data as unknown as Data;
    });

    if (!restoredData) return null;

    if (key === "puck_home") {
        await syncTestimonialClients(restoredData);
    }

    return true;
}

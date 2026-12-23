import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ uuid: string }> },
) {
    try {
        const currentUser = await getCurrentUser();

        if (!currentUser) {
            return NextResponse.json(
                { error: "Необходима авторизация" },
                { status: 401 },
            );
        }

        if (!currentUser.isAdmin) {
            return NextResponse.json(
                { error: "Недостаточно прав" },
                { status: 403 },
            );
        }

        const { uuid } = await params;
        const search = request.nextUrl.searchParams.get("q")?.trim() ?? "";

        const organization = await prisma.organizations.findUnique({
            where: { uuid },
            select: { uuid: true },
        });

        if (!organization) {
            return NextResponse.json(
                { error: "Организация не найдена" },
                { status: 404 },
            );
        }

        const links = await prisma.client_organizations.findMany({
            where: {
                organization_uuid: uuid,
            },
            include: {
                users: true,
            },
            orderBy: {
                joined_at: "asc",
            },
        });

        const members = links.map((link) => ({
            id: link.users.id,
            uuid: link.users.uuid,
            username: link.users.username,
            email: link.users.email,
            full_name: link.users.full_name,
            phone: link.users.phone,
            avatar_url: link.users.avatar_url,
            is_active: link.users.is_active,
            blocked: link.users.blocked,
            role_in_company: link.role_in_company,
            is_primary: link.is_primary,
            joined_at: link.joined_at?.toISOString() ?? null,
        }));

        const memberUuids = links.map((link) => link.client_user_uuid);

        const availableUsers = await prisma.users.findMany({
            where: {
                uuid: {
                    notIn: memberUuids,
                },
                ...(search
                    ? {
                          OR: [
                              {
                                  username: {
                                      contains: search,
                                  },
                              },
                              {
                                  email: {
                                      contains: search,
                                  },
                              },
                              {
                                  full_name: {
                                      contains: search,
                                  },
                              },
                          ],
                      }
                    : {}),
            },
            select: {
                id: true,
                uuid: true,
                username: true,
                email: true,
                full_name: true,
                phone: true,
                is_active: true,
                blocked: true,
            },
            orderBy: [{ full_name: "asc" }, { username: "asc" }],
            take: 30,
        });

        return NextResponse.json({
            members,
            availableUsers,
        });
    } catch (error) {
        console.error("[GET ORGANIZATION MEMBERS]", error);

        return NextResponse.json(
            { error: "Не удалось загрузить состав организации" },
            { status: 500 },
        );
    }
}

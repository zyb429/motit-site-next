import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { logSecurityEvent } from "@/lib/security-log";
import { CredentialsSignin } from "next-auth";

class UserNotFoundError extends CredentialsSignin {
    code = "user_not_found";
}

class InvalidPasswordError extends CredentialsSignin {
    code = "invalid_password";
}

class UserBlockedError extends CredentialsSignin {
    code = "user_blocked";
}

export type UserRole = "admin" | "client" | "worker" | "statistics";

export type CurrentUser = {
    id: number;
    uuid: string;
    username: string;
    email: string;
    full_name?: string;
    phone?: string;
    avatar_url?: string | null;
    bio?: string | null;
    role: UserRole | null;
    isAdmin: boolean;
    isWorker: boolean;
    isClient: boolean;
    isStatistics: boolean;
};

function parseRole(rawType: string | null | undefined): UserRole | null {
    if (!rawType) return null;

    const t = rawType.toLowerCase();

    if (t === "admin") return "admin";
    if (t === "client" || t === "authenticated") return "client";
    if (t === "worker" || t === "support") return "worker";
    if (t === "statistics") return "statistics";

    return null;
}

function getRequestMetadata(request: Request) {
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

async function safeLogSecurityEvent(
    data: Parameters<typeof logSecurityEvent>[0],
) {
    try {
        const result = await logSecurityEvent(data);

        console.info("[SecurityLog] Event saved:", {
            event: data.event,
            status: data.status,
            uuid: result.uuid,
        });

        return true;
    } catch (error) {
        console.error("[SecurityLog] Failed to write event:", {
            event: data.event,
            status: data.status,
            error,
        });

        return false;
    }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
    secret: process.env.AUTH_SECRET,

    session: {
        strategy: "jwt",
    },

    pages: {
        signIn: "/login",
    },

    trustHost: true,
    debug: process.env.NODE_ENV === "development",

    providers: [
        Credentials({
            credentials: {
                identifier: {
                    label: "Email или username",
                    type: "text",
                },
                password: {
                    label: "Пароль",
                    type: "password",
                },
            },

            async authorize(credentials, request) {
                console.log("[AUTH] authorize() CALLED");
                const identifier = String(credentials?.identifier ?? "").trim();

                const password = String(credentials?.password ?? "");

                const requestMetadata = getRequestMetadata(request);

                // Пустые данные
                if (!identifier || !password) {
                    await safeLogSecurityEvent({
                        event: "login_failed",
                        status: "failure",
                        severity: "warning",
                        ...requestMetadata,
                        meta: {
                            reason: "missing_credentials",
                        },
                    });

                    return null;
                }

                // Поиск пользователя
                const user = await prisma.users.findFirst({
                    where: {
                        OR: [{ email: identifier }, { username: identifier }],
                    },
                    include: {
                        users_role_lnk: {
                            include: {
                                roles: true,
                            },
                        },
                    },
                });

                // Пользователь не найден
                if (!user) {
                    await safeLogSecurityEvent({
                        event: "login_failed",
                        status: "failure",
                        severity: "warning",
                        ...requestMetadata,
                        meta: {
                            reason: "user_not_found",
                        },
                    });

                    throw new UserNotFoundError();
                }

                // Аккаунт заблокирован
                if (user.blocked) {
                    await safeLogSecurityEvent({
                        subjectUuid: user.uuid,
                        event: "login_failed",
                        status: "blocked",
                        severity: "warning",
                        ...requestMetadata,
                        meta: {
                            reason: "account_blocked",
                        },
                    });

                    throw new UserBlockedError();
                }

                // У пользователя нет пароля
                if (!user.password_hash) {
                    await safeLogSecurityEvent({
                        subjectUuid: user.uuid,
                        event: "login_failed",
                        status: "failure",
                        severity: "warning",
                        ...requestMetadata,
                        meta: {
                            reason: "password_not_set",
                        },
                    });

                    throw new InvalidPasswordError();
                }

                // Проверка пароля
                const ok = await bcrypt.compare(password, user.password_hash);

                if (!ok) {
                    await safeLogSecurityEvent({
                        subjectUuid: user.uuid,
                        event: "login_failed",
                        status: "failure",
                        severity: "warning",
                        ...requestMetadata,
                        meta: {
                            reason: "invalid_password",
                        },
                    });

                    throw new InvalidPasswordError();
                }

                // Определение роли
                const roleType = user.users_role_lnk?.[0]?.roles?.name ?? null;

                const role = parseRole(roleType);

                // Успешная авторизация
                await safeLogSecurityEvent({
                    actorUuid: user.uuid,
                    subjectUuid: user.uuid,
                    event: "login_success",
                    status: "success",
                    severity: "info",
                    ...requestMetadata,
                    meta: {
                        username: user.username,
                        role: roleType,
                    },
                });

                return {
                    id: String(user.id),
                    uuid: user.uuid,
                    name: user.username ?? "",
                    email: user.email ?? "",
                    username: user.username ?? "",
                    full_name: user.full_name ?? "",
                    phone: user.phone ?? "",
                    bio: user.bio ?? null,
                    avatar_url: user.avatar_url ?? null,
                    roleType,
                    role,
                };
            },
        }),
    ],

    callbacks: {
        async jwt({ token, user }) {
            const t = token as unknown as {
                id?: number;
                uuid?: string;
                username?: string;
                full_name?: string;
                phone?: string;
                bio?: string | null;
                avatar_url?: string | null;
                roleType?: string | null;
                role?: UserRole | null;
            };

            if (user) {
                const u = user as unknown as {
                    id: string;
                    uuid?: string;
                    username?: string;
                    full_name?: string;
                    phone?: string;
                    bio?: string | null;
                    avatar_url?: string | null;
                    roleType?: string | null;
                    role?: UserRole | null;
                };

                t.id = Number(u.id);
                t.uuid = u.uuid;
                t.username = u.username;
                t.full_name = u.full_name;
                t.phone = u.phone;
                t.bio = u.bio;
                t.avatar_url = u.avatar_url;
                t.roleType = u.roleType;
                t.role = u.role;
            }

            return token;
        },

        async session({ session, token }) {
            const t = token as unknown as {
                id?: number;
                uuid?: string;
                username?: string;
                full_name?: string;
                phone?: string;
                bio?: string | null;
                avatar_url?: string | null;
                roleType?: string | null;
                role?: UserRole | null;
            };

            if (!t.id) {
                return session;
            }

            session.user = {
                ...session.user,
                id: t.id,
                uuid: t.uuid ?? "",
                username: t.username ?? "",
                full_name: t.full_name,
                phone: t.phone,
                bio: t.bio,
                avatar_url: t.avatar_url,
                roleType: t.roleType ?? null,
                role: t.role ?? null,
            } as typeof session.user;

            return session;
        },
    },
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
    try {
        const session = await auth();

        const u = session?.user;

        if (!u || !u.id) return null;

        const dbUser = await prisma.users.findUnique({
            where: {
                id: u.id,
            },
            include: {
                users_role_lnk: {
                    include: {
                        roles: true,
                    },
                },
            },
        });

        if (!dbUser) {
            return null;
        }

        if (dbUser.blocked) {
            return null;
        }

        const roleType = dbUser.users_role_lnk?.[0]?.roles?.name ?? null;

        const role = parseRole(roleType);

        return {
            id: dbUser.id,
            uuid: dbUser.uuid,
            username: dbUser.username ?? "",
            email: dbUser.email ?? "",
            full_name: dbUser.full_name || undefined,
            phone: dbUser.phone || undefined,
            avatar_url: dbUser.avatar_url ?? null,
            bio: dbUser.bio ?? null,
            role,
            isAdmin: role === "admin",
            isWorker: role === "worker",
            isClient: role === "client",
            isStatistics: role === "statistics",
        };
    } catch (err) {
        console.error("[getCurrentUser] error:", err);
        return null;
    }
}

export async function isAuthenticated() {
    const user = await getCurrentUser();
    return !!user;
}

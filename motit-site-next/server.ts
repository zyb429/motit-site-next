import { createServer } from "node:http";
import { Server, type Socket } from "socket.io";
import Redis from "ioredis";

import { prisma } from "./src/lib/prisma";
import { verifySocketToken } from "./src/lib/socket-token";

const PORT = Number(process.env.WS_PORT ?? 3001);

const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

const httpServer = createServer();

const io = new Server(httpServer, {
    cors: {
        origin: SITE_URL,
        credentials: true,
    },
    transports: ["websocket", "polling"],
});

const pub = new Redis(REDIS_URL);
const sub = new Redis(REDIS_URL);
const presence = new Redis(REDIS_URL);

type AuthenticatedSocket = Socket & {
    data: {
        userUuid: string;
    };
};

function isUuid(value: unknown): value is string {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            value,
        )
    );
}

function isAuthenticatedSocket(socket: Socket): socket is AuthenticatedSocket {
    return typeof socket.data.userUuid === "string";
}

async function isChatMember(
    chatUuid: string,
    userUuid: string,
): Promise<boolean> {
    try {
        const member = await prisma.chat_members.findFirst({
            where: {
                chat_uuid: chatUuid,
                user_uuid: userUuid,
            },
            select: {
                id: true,
            },
        });

        return !!member;
    } catch (error) {
        console.error("[ws] membership check failed:", error);
        return false;
    }
}

/**
 * Возвращает пользовательские комнаты всех участников чата.
 * Это позволяет доставлять события во все вкладки и на все
 * устройства каждого участника, а не только в активный чат.
 */
async function getChatMemberRooms(chatUuid: string): Promise<string[]> {
    try {
        const members = await prisma.chat_members.findMany({
            where: {
                chat_uuid: chatUuid,
            },
            select: {
                user_uuid: true,
            },
        });

        return [
            ...new Set(
                members
                    .map((member) => member.user_uuid)
                    .filter((uuid): uuid is string => isUuid(uuid))
                    .map((uuid) => `user:${uuid}`),
            ),
        ];
    } catch (error) {
        console.error("[ws] failed to load chat members:", error);
        return [];
    }
}

/**
 * Отправляет событие в комнату чата и комнаты его участников.
 *
 * Socket.IO объединяет комнаты при такой цепочке .to(),
 * поэтому сокет, состоящий одновременно в chat и user room,
 * получит событие только один раз.
 */
async function emitToChatMembers(
    chatUuid: string,
    event: string,
    payload: unknown,
) {
    const rooms = await getChatMemberRooms(chatUuid);

    let broadcaster = io.to(`chat:${chatUuid}`);

    for (const room of rooms) {
        broadcaster = broadcaster.to(room);
    }

    broadcaster.emit(event, payload);
}

async function publishPresence(userUuid: string, status: "online" | "offline") {
    await pub.publish(
        `presence:${userUuid}`,
        JSON.stringify({
            userUuid,
            status,
        }),
    );
}

async function refreshPresence(userUuid: string) {
    await presence.set(`presence:${userUuid}`, "1", "EX", 60);
}

async function loadOnlineUsers(socket: Socket, currentUserUuid: string) {
    try {
        let cursor = "0";

        do {
            const [nextCursor, keys] = await presence.scan(
                cursor,
                "MATCH",
                "presence:*",
                "COUNT",
                100,
            );

            cursor = nextCursor;

            const userUuids = keys
                .map((key) => key.replace("presence:", ""))
                .filter((uuid) => uuid !== currentUserUuid && isUuid(uuid));

            if (userUuids.length === 0) continue;

            const values = await presence.mget(
                ...userUuids.map((uuid) => `presence:${uuid}`),
            );

            values.forEach((value, index) => {
                if (value) {
                    socket.emit("presence:update", {
                        userUuid: userUuids[index],
                        status: "online",
                    });
                }
            });
        } while (cursor !== "0");
    } catch (error) {
        console.error("[ws] failed to load online users:", error);
    }
}

// Redis subscriptions

sub.on("error", (error) => {
    console.error("[ws] Redis subscriber error:", error);
});

pub.on("error", (error) => {
    console.error("[ws] Redis publisher error:", error);
});

presence.on("error", (error) => {
    console.error("[ws] Redis presence error:", error);
});

sub.psubscribe("chat:*", "typing:*", "presence:*", "user:*").catch((error) => {
    console.error("[ws] Redis subscription failed:", error);
});

sub.on(
    "pmessage",
    async (_pattern: string, channel: string, message: string) => {
        try {
            const payload = JSON.parse(message);

            // --------------------------------------------------
            // События чатов
            // --------------------------------------------------

            if (channel.startsWith("chat:")) {
                const parts = channel.split(":");
                const chatUuid = parts[1];
                const kind = parts[2];

                if (!isUuid(chatUuid)) return;

                if (kind === "read") {
                    await emitToChatMembers(chatUuid, "message:read", payload);

                    return;
                }

                let eventName: string;

                switch (payload?.event) {
                    case "message:deleted":
                        eventName = "message:deleted";
                        break;

                    case "message:edited":
                        eventName = "message:edited";
                        break;

                    case "message:pinned":
                        eventName = "message:pinned";
                        break;

                    case "message:unpinned":
                        eventName = "message:unpinned";
                        break;

                    default:
                        // Старый API использует канал :messages.
                        // Он также должен доставлять message:new.
                        eventName = "message:new";
                        break;
                }

                await emitToChatMembers(chatUuid, eventName, payload);

                return;
            }

            // --------------------------------------------------
            // Индикатор набора текста
            // --------------------------------------------------

            if (channel.startsWith("typing:")) {
                const chatUuid = channel.split(":")[1];

                if (!isUuid(chatUuid)) return;

                await emitToChatMembers(chatUuid, "typing", payload);

                return;
            }

            // --------------------------------------------------
            // Присутствие пользователей
            // --------------------------------------------------

            if (channel.startsWith("presence:")) {
                io.emit("presence:update", payload);
                return;
            }

            // --------------------------------------------------
            // События конкретного пользователя
            // --------------------------------------------------

            if (channel.startsWith("user:")) {
                const parts = channel.split(":");
                const userUuid = parts[1];
                const kind = parts[2];

                if (!isUuid(userUuid) || kind !== "chats") {
                    return;
                }

                const userRoom = `user:${userUuid}`;

                if (payload.event === "chat:updated") {
                    io.to(userRoom).emit("chat:updated", payload);
                } else if (payload.event === "chat:created") {
                    io.to(userRoom).emit("chat:created", payload);
                } else if (payload.event === "chat:removed") {
                    io.to(userRoom).emit("chat:removed", payload);

                    if (isUuid(payload.chatUuid)) {
                        io.in(userRoom).socketsLeave(
                            `chat:${payload.chatUuid}`,
                        );
                    }
                }
            }
        } catch (error) {
            console.error("[ws] failed to process Redis message:", error);
        }
    },
);

// ------------------------------------------------------
// Authentication middleware
// ------------------------------------------------------

io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        const payload = verifySocketToken(token);

        if (!payload) {
            return next(new Error("Unauthorized"));
        }

        const user = await prisma.users.findUnique({
            where: {
                uuid: payload.sub,
            },
            select: {
                uuid: true,
                blocked: true,
            },
        });

        if (!user || user.blocked) {
            return next(new Error("Unauthorized"));
        }

        socket.data.userUuid = user.uuid;

        next();
    } catch (error) {
        console.error("[ws] authentication failed:", error);
        next(new Error("Unauthorized"));
    }
});

// ------------------------------------------------------
// Socket connection
// ------------------------------------------------------

io.on("connection", (socket) => {
    if (!isAuthenticatedSocket(socket)) {
        socket.disconnect(true);
        return;
    }

    const userUuid = socket.data.userUuid;
    const userRoom = `user:${userUuid}`;

    // Все устройства и вкладки пользователя входят
    // в одну пользовательскую комнату.
    void socket.join(userRoom);

    console.log(`[ws] + ${userUuid} (${socket.id})`);

    // ----------------------------------------------------
    // Presence
    // ----------------------------------------------------

    socket.on("presence:sync", async () => {
        await loadOnlineUsers(socket, userUuid);
    });

    const initializePresence = async () => {
        try {
            await refreshPresence(userUuid);
            await publishPresence(userUuid, "online");
            await loadOnlineUsers(socket, userUuid);
        } catch (error) {
            console.error("[ws] presence initialization failed:", error);
        }
    };

    void initializePresence();

    const heartbeat = setInterval(() => {
        void refreshPresence(userUuid).catch((error) => {
            console.error("[ws] presence heartbeat failed:", error);
        });
    }, 30_000);

    // ----------------------------------------------------
    // Chat rooms
    // ----------------------------------------------------
    socket.on(
        "chat:join",
        async (
            chatUuid: unknown,
            acknowledge?: (result: { ok: boolean }) => void,
        ) => {
            const reply = (ok: boolean) => {
                if (typeof acknowledge === "function") {
                    acknowledge({ ok });
                }
            };

            if (!isUuid(chatUuid)) {
                reply(false);
                return;
            }

            try {
                const allowed = await isChatMember(chatUuid, userUuid);

                if (!allowed) {
                    console.warn(
                        "[ws] chat access denied:",
                        userUuid,
                        chatUuid,
                    );

                    socket.emit("chat:access_denied", {
                        chatUuid,
                    });

                    reply(false);
                    return;
                }

                if (!socket.connected) {
                    reply(false);
                    return;
                }

                await socket.join(`chat:${chatUuid}`);

                console.log("[ws] joined chat:", userUuid, chatUuid);

                reply(true);
            } catch (error) {
                console.error(
                    "[ws] chat:join failed:",
                    userUuid,
                    chatUuid,
                    error,
                );

                reply(false);
            }
        },
    );

    // ----------------------------------------------------
    // Typing indicator
    // ----------------------------------------------------

    socket.on("typing:start", async (data: { chatUuid?: unknown } | null) => {
        const chatUuid = data?.chatUuid;

        if (!isUuid(chatUuid)) return;

        const allowed = await isChatMember(chatUuid, userUuid);

        if (!allowed) return;

        try {
            await pub.publish(
                `typing:${chatUuid}`,
                JSON.stringify({
                    chatUuid,
                    userUuid,
                    typing: true,
                }),
            );
        } catch (error) {
            console.error("[ws] typing:start publish failed:", error);
        }
    });

    socket.on("typing:stop", async (data: { chatUuid?: unknown } | null) => {
        const chatUuid = data?.chatUuid;

        if (!isUuid(chatUuid)) return;

        const allowed = await isChatMember(chatUuid, userUuid);

        if (!allowed) return;

        try {
            await pub.publish(
                `typing:${chatUuid}`,
                JSON.stringify({
                    chatUuid,
                    userUuid,
                    typing: false,
                }),
            );
        } catch (error) {
            console.error("[ws] typing:stop publish failed:", error);
        }
    });

    // ----------------------------------------------------
    // Disconnect
    // ----------------------------------------------------

    socket.on("disconnect", async () => {
        clearInterval(heartbeat);

        try {
            const sockets = await io.in(userRoom).fetchSockets();

            // Не переводим пользователя offline,
            // если у него осталась другая вкладка или устройство.
            if (sockets.length === 0) {
                await presence.del(`presence:${userUuid}`);
                await publishPresence(userUuid, "offline");
            }
        } catch (error) {
            console.error("[ws] disconnect presence error:", error);
        }

        console.log(`[ws] - ${userUuid} (${socket.id})`);
    });
});

// ------------------------------------------------------
// Start server
// ------------------------------------------------------

httpServer.listen(PORT, () => {
    console.log(`[ws] listening on :${PORT}`);
});

// ------------------------------------------------------
// Shutdown
// ------------------------------------------------------

async function shutdown() {
    console.log("[ws] shutting down...");

    io.close();

    await Promise.allSettled([
        pub.quit(),
        sub.quit(),
        presence.quit(),
        prisma.$disconnect(),
    ]);

    httpServer.close(() => {
        process.exit(0);
    });
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

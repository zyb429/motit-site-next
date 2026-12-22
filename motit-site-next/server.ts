
import { createServer } from "node:http";
import { Server, type Socket } from "socket.io";
import Redis from "ioredis";

import { prisma } from "./src/lib/prisma";
import { verifySocketToken } from "./src/lib/socket-token";

const PORT = Number(process.env.WS_PORT ?? 3001);
const REDIS_URL =
  process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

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

const presenceTimers = new Map<string, NodeJS.Timeout>();

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function isAuthenticatedSocket(
  socket: Socket,
): socket is AuthenticatedSocket {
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

async function publishPresence(
  userUuid: string,
  status: "online" | "offline",
) {
  await pub.publish(
    `presence:${userUuid}`,
    JSON.stringify({ userUuid, status }),
  );
}

async function refreshPresence(userUuid: string) {
  await presence.set(
    `presence:${userUuid}`,
    "1",
    "EX",
    60,
  );
}

async function loadOnlineUsers(
  socket: Socket,
  currentUserUuid: string,
) {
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
        .filter(
          (uuid) =>
            uuid !== currentUserUuid &&
            isUuid(uuid),
        );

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
sub.psubscribe(
  "chat:*",
  "typing:*",
  "presence:*",
  "user:*",
);

sub.on(
  "pmessage",
  (_pattern: string, channel: string, message: string) => {
    try {
      const payload = JSON.parse(message);

      if (channel.startsWith("chat:")) {
        const parts = channel.split(":");
        const chatUuid = parts[1];
        const kind = parts[2];

        if (kind === "read") {
          io.to(`chat:${chatUuid}`).emit(
            "message:read",
            payload,
          );
        } else if (payload.event === "message:deleted") {
          io.to(`chat:${chatUuid}`).emit(
            "message:deleted",
            payload,
          );
        } else if (payload.event === "message:edited") {
          io.to(`chat:${chatUuid}`).emit(
            "message:edited",
            payload,
          );
        } else if (payload.event === "message:pinned") {
          io.to(`chat:${chatUuid}`).emit(
            "message:pinned",
            payload,
          );
        } else if (payload.event === "message:unpinned") {
          io.to(`chat:${chatUuid}`).emit(
            "message:unpinned",
            payload,
          );
        } else {
          io.to(`chat:${chatUuid}`).emit(
            "message:new",
            payload,
          );
        }

        return;
      }

      if (channel.startsWith("typing:")) {
        const chatUuid = channel.split(":")[1];

        io.to(`chat:${chatUuid}`).emit(
          "typing",
          payload,
        );

        return;
      }

      if (channel.startsWith("presence:")) {
        io.emit("presence:update", payload);
        return;
      }

      if (channel.startsWith("user:")) {
        const parts = channel.split(":");
        const userUuid = parts[1];
        const kind = parts[2];

        if (kind !== "chats") return;

        const userRoom = `user:${userUuid}`;

        if (payload.event === "chat:updated") {
          io.to(userRoom).emit("chat:updated", payload);
        } else if (payload.event === "chat:created") {
          io.to(userRoom).emit("chat:created", payload);
        } else {
          io.to(userRoom).emit("chat:removed", payload);

          if (isUuid(payload.chatUuid)) {
            io.in(userRoom).socketsLeave(
              `chat:${payload.chatUuid}`,
            );
          }
        }
      }
    } catch (error) {
      console.error("[ws] failed to parse Redis message:", error);
    }
  },
);

// Authentication middleware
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

io.on("connection", async (socket) => {
  if (!isAuthenticatedSocket(socket)) {
    socket.disconnect(true);
    return;
  }

  const userUuid = socket.data.userUuid;

  socket.join(`user:${userUuid}`);

  console.log(`[ws] + ${userUuid} (${socket.id})`);

  await loadOnlineUsers(socket, userUuid);

  try {
    await refreshPresence(userUuid);
    await publishPresence(userUuid, "online");
  } catch (error) {
    console.error("[ws] presence initialization failed:", error);
  }

  const heartbeat = setInterval(() => {
    void refreshPresence(userUuid).catch((error) => {
      console.error("[ws] presence heartbeat failed:", error);
    });
  }, 30_000);

  socket.on("chat:join", async (chatUuid: unknown) => {
    if (!isUuid(chatUuid)) return;

    const allowed = await isChatMember(chatUuid, userUuid);

    if (!allowed) {
      socket.emit("chat:access_denied", { chatUuid });
      return;
    }

    await socket.join(`chat:${chatUuid}`);
  });

  socket.on("chat:leave", (chatUuid: unknown) => {
    if (!isUuid(chatUuid)) return;

    void socket.leave(`chat:${chatUuid}`);
  });

  socket.on(
    "typing:start",
    async (data: { chatUuid?: unknown } | null) => {
      const chatUuid = data?.chatUuid;

      if (!isUuid(chatUuid)) return;

      if (!socket.rooms.has(`chat:${chatUuid}`)) return;

      const allowed = await isChatMember(chatUuid, userUuid);

      if (!allowed) {
        await socket.leave(`chat:${chatUuid}`);
        return;
      }

      await pub.publish(
        `typing:${chatUuid}`,
        JSON.stringify({
          chatUuid,
          userUuid,
          typing: true,
        }),
      );
    },
  );

  socket.on(
    "typing:stop",
    async (data: { chatUuid?: unknown } | null) => {
      const chatUuid = data?.chatUuid;

      if (!isUuid(chatUuid)) return;

      if (!socket.rooms.has(`chat:${chatUuid}`)) return;

      const allowed = await isChatMember(chatUuid, userUuid);

      if (!allowed) {
        await socket.leave(`chat:${chatUuid}`);
        return;
      }

      await pub.publish(
        `typing:${chatUuid}`,
        JSON.stringify({
          chatUuid,
          userUuid,
          typing: false,
        }),
      );
    },
  );

  socket.on("disconnect", async () => {
    clearInterval(heartbeat);

    try {
      // Не отключаем пользователя от presence,
      // если у него остались другие активные соединения.
      const sockets = await io.in(`user:${userUuid}`).fetchSockets();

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

httpServer.listen(PORT, () => {
  console.log(`[ws] listening on :${PORT}`);
});

async function shutdown() {
  console.log("[ws] shutting down...");

  for (const timer of presenceTimers.values()) {
    clearInterval(timer);
  }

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

"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;
let currentUuid: string | null = null;

async function requestSocketToken(): Promise<string> {
    const response = await fetch("/api/socket-token", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
            "Content-Type": "application/json",
        },
    });

    if (!response.ok) {
        throw new Error(`Socket authorization failed: ${response.status}`);
    }

    const data = (await response.json()) as {
        token?: string;
    };

    if (!data.token) {
        throw new Error("Socket token was not returned");
    }

    return data.token;
}

export function getSocket(userUuid: string): Socket {
    if (!userUuid) {
        throw new Error("[socket] userUuid is required");
    }

    if (socket && currentUuid === userUuid) {
        return socket;
    }

    if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
        socket = null;
    }

    currentUuid = userUuid;

    socket = io(process.env.NEXT_PUBLIC_WS_URL ?? "http://localhost:3001", {
        auth: (callback) => {
            requestSocketToken()
                .then((token) => callback({ token }))
                .catch((error) => {
                    console.error("[socket] authorization error:", error);
                    callback({ token: "" });
                });
        },

        transports: ["websocket", "polling"],

        autoConnect: false,

        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
    });

    socket.on("connect", () => {
        console.log("[socket] connected:", socket?.id);
    });

    socket.on("disconnect", (reason) => {
        console.log("[socket] disconnected:", reason);
    });

    socket.on("connect_error", (error) => {
        console.error("[socket] connection error:", error.message);
    });

    return socket;
}

export function disconnectSocket() {
    if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
    }

    socket = null;
    currentUuid = null;
}

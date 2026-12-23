"use client";

import { useCallback, useEffect, useState } from "react";
import { getSocket } from "@/lib/socket-client";

type PresencePayload = {
    userUuid: string;
    status: "online" | "offline";
};

export function usePresence(userUuid: string) {
    const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

    useEffect(() => {
        const socket = getSocket(userUuid);

        const handlePresence = (payload: PresencePayload) => {
            if (!payload?.userUuid) return;

            setOnlineUsers((prev) => {
                const next = new Set(prev);

                if (payload.status === "online") {
                    next.add(payload.userUuid);
                } else if (payload.status === "offline") {
                    next.delete(payload.userUuid);
                }

                return next;
            });
        };

        const handleConnect = () => {
            console.log("[presence] requesting synchronization");

            socket.emit("presence:sync");
        };

        socket.on("presence:update", handlePresence);
        socket.on("connect", handleConnect);

        if (socket.connected) {
            handleConnect();
        }

        return () => {
            socket.off("presence:update", handlePresence);
            socket.off("connect", handleConnect);
        };
    }, [userUuid]);

    const isOnline = useCallback(
        (uuid: string) => onlineUsers.has(uuid),
        [onlineUsers],
    );

    return { isOnline };
}

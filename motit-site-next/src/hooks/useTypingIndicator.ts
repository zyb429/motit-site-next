"use client";

import { useCallback, useEffect, useRef } from "react";
import { getSocket } from "@/lib/socket-client";

export function useTypingIndicator(
    userUuid: string,
    chatUuid: string,
    delay = 2000,
) {
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const isTypingRef = useRef(false);

    const stopTimer = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const sendStart = useCallback(() => {
        const socket = getSocket(userUuid);

        if (!socket.connected) return;

        socket.emit("typing:start", { chatUuid });

        console.log("[typing] start sent:", chatUuid);
    }, [userUuid, chatUuid]);

    const sendStop = useCallback(() => {
        const socket = getSocket(userUuid);

        if (!socket.connected) return;

        socket.emit("typing:stop", { chatUuid });

        console.log("[typing] stop sent:", chatUuid);
    }, [userUuid, chatUuid]);

    const signalTyping = useCallback(() => {
        const socket = getSocket(userUuid);

        if (!isTypingRef.current) {
            isTypingRef.current = true;

            if (socket.connected) {
                sendStart();
            }
        }

        stopTimer();

        timerRef.current = setTimeout(() => {
            if (isTypingRef.current) {
                isTypingRef.current = false;
                sendStop();
            }

            timerRef.current = null;
        }, delay);
    }, [userUuid, delay, sendStart, sendStop, stopTimer]);

    const stopTyping = useCallback(() => {
        stopTimer();

        if (isTypingRef.current) {
            isTypingRef.current = false;
            sendStop();
        }
    }, [sendStop, stopTimer]);

    useEffect(() => {
        const socket = getSocket(userUuid);

        const handleConnect = () => {
            if (isTypingRef.current) {
                sendStart();
            }
        };

        socket.on("connect", handleConnect);

        return () => {
            socket.off("connect", handleConnect);
        };
    }, [userUuid, sendStart]);

    useEffect(() => {
        return () => {
            stopTimer();

            if (isTypingRef.current) {
                isTypingRef.current = false;
                sendStop();
            }
        };
    }, [chatUuid, sendStop, stopTimer]);

    return {
        signalTyping,
        stopTyping,
    };
}

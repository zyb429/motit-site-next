// src/app/(admin)/admin/clear-stale-session.tsx
"use client";

import { useEffect, useRef } from "react";
import { clearStaleSessionAction } from "./clear-stale-session-action";

export function ClearStaleSession({ from = "/admin" }: { from?: string }) {
    const hasStarted = useRef(false);

    useEffect(() => {
        if (hasStarted.current) {
            return;
        }

        hasStarted.current = true;
        void clearStaleSessionAction(from);
    }, [from]);

    return (
        <div className="fixed inset-0 flex items-center justify-center text-sm opacity-70 bg-(--bg-primary)">
            Очищаем сессию…
        </div>
    );
}

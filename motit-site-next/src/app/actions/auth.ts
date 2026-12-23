"use server";

import { auth, signOut } from "@/lib/auth";
import { logSecurityEvent } from "@/lib/security-log";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function logoutAction() {
    console.info("[AUTH] logoutAction() CALLED");

    try {
        const session = await auth();

        console.info("[AUTH] Session obtained:", {
            authenticated: !!session?.user,
            hasUuid: !!session?.user?.uuid,
        });

        const userUuid = session?.user?.uuid;

        if (userUuid) {
            const requestHeaders = await headers();
            const forwardedFor = requestHeaders.get("x-forwarded-for");

            await logSecurityEvent({
                actorUuid: userUuid,
                subjectUuid: userUuid,
                event: "logout",
                status: "success",
                severity: "info",
                ipAddress:
                    forwardedFor?.split(",")[0]?.trim() ||
                    requestHeaders.get("x-real-ip") ||
                    null,
                userAgent: requestHeaders.get("user-agent"),
                requestId:
                    requestHeaders.get("x-request-id") ||
                    requestHeaders.get("x-correlation-id"),
                meta: {
                    username: session.user.username ?? null,
                },
            });

            console.info("[AUTH] Logout event recorded");
        } else {
            console.warn("[AUTH] Logout event skipped: no user UUID");
        }
    } catch (error) {
        console.error("[AUTH] Logout logging failed:", error);
    }

    console.info("[AUTH] Calling signOut()");

    await signOut({ redirect: false });

    console.info("[AUTH] Redirecting to /login");

    redirect("/login");
}

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ActivityHistoryClient } from "./ActivityHistoryClient";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "История активности — Админка Motit",
    robots: { index: false, follow: false },
};

const ALLOWED_ROLES = new Set(["admin", "statistics"]);

export default async function ActivityPage({
    searchParams,
}: {
    searchParams: Promise<{
        targetType?: string;
        action?: string;
        page?: string;
    }>;
}) {
    const user = await getCurrentUser();
    if (!user) redirect("/login?from=/admin/activity");
    if (!user.role || !ALLOWED_ROLES.has(user.role)) {
        redirect("/admin");
    }

    const { targetType = "", action = "", page = "1" } = await searchParams;

    return (
        <ActivityHistoryClient
            initialTargetType={targetType}
            initialAction={action}
            initialPage={Number(page) || 1}
        />
    );
}

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SecurityLogsClient } from "./SecurityLogsClient";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Журнал безопасности — Админка Motit",
    robots: { index: false, follow: false },
};

export default async function SecurityLogsPage() {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/login?from=/admin/security-logs");
    }

    if (user.role !== "admin") {
        redirect("/admin");
    }

    return <SecurityLogsClient />;
}

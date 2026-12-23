import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin/Sidebar";
import { MobileMenuButton } from "@/components/mobile-menu/MobileMenuButton";
import { ThemedProviders } from "@/components/ThemedProviders";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { ChatNotifications } from "@/components/chat/ChatNotifications";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const user = await getCurrentUser();

    if (!user) {
        redirect("/login?from=/admin");
    }

    const allowed = user.isAdmin || user.role === "worker";

    if (!allowed) {
        redirect("/");
    }

    const cookieStore = await cookies();
    const initialCollapsed =
        cookieStore.get("admin-sidebar-collapsed")?.value === "1";

    return (
        <ThemedProviders>
            <div className="h-dvh bg-(--bg-primary) flex overflow-hidden">
                <Suspense
                    fallback={
                        <aside
                            className={`${
                                initialCollapsed ? "w-20" : "w-64"
                            } h-dvh shrink-0 border-r border-(--border) bg-(--bg-card)`}
                        />
                    }
                >
                    <AdminSidebar
                        user={user}
                        initialCollapsed={initialCollapsed}
                    />
                </Suspense>

                <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
                    <div className="shrink-0 h-14 flex items-center justify-between px-3 border-b border-(--border) lg:hidden">
                        <MobileMenuButton />
                        <NotificationBell />
                    </div>

                    <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-y-auto overscroll-y-contain touch-pan-y">
                        {children}
                    </div>
                </main>
            </div>

            <ChatNotifications />
        </ThemedProviders>
    );
}

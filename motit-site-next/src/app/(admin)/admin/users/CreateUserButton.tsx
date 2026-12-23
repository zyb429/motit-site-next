"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { UserModal } from "@/components/admin/UserModal";

type Role = {
    id: number;
    name: string;
    type: string;
};

export function CreateUserButton({ roles }: { roles: Role[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [creating, setCreating] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setCreating(true)}
                disabled={isPending}
                className="px-3 sm:px-5 py-2 bg-(--accent) text-(--bg-primary) rounded-lg hover:bg-(--accent-hover) flex items-center gap-1.5 sm:gap-2 shadow-sm hover:shadow transition-all font-medium text-xs sm:text-sm shrink-0 disabled:opacity-50"
            >
                <Plus className="w-4 h-4" />
                <span>Создать</span>
            </button>

            {creating && (
                <UserModal
                    roles={roles}
                    onClose={() => setCreating(false)}
                    onSaved={() => {
                        setCreating(false);
                        startTransition(() => router.refresh());
                    }}
                />
            )}
        </>
    );
}

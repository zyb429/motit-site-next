"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { OrganizationModal } from "@/components/admin/OrganizationModal";

export function CreateOrganizationButton() {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [creating, setCreating] = useState(false);

    return (
        <>
            <button
                type="button"
                onClick={() => setCreating(true)}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-(--accent) text-(--bg-primary) hover:bg-(--accent-hover) shadow-sm hover:shadow transition-all font-medium text-xs sm:text-sm shrink-0 disabled:opacity-50"
            >
                <Plus className="w-4 h-4" />
                <span className="hidden xs:inline">Создать организацию</span>
                <span className="xs:hidden">Создать</span>
            </button>

            {creating && (
                <OrganizationModal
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

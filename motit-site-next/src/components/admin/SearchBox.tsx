"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

interface SearchBoxProps {
    initialQuery: string;
    basePath: string;
    preserve?: Record<string, string | undefined>;
    placeholder?: string;
    className?: string;
}

export function SearchBox({
    initialQuery,
    basePath,
    preserve = {},
    placeholder = "Поиск...",
    className = "",
}: SearchBoxProps) {
    const router = useRouter();
    const [value, setValue] = useState(initialQuery || "");
    const [previousInitialQuery, setPreviousInitialQuery] =
        useState(initialQuery);

    if (initialQuery !== previousInitialQuery) {
        setPreviousInitialQuery(initialQuery);
        setValue(initialQuery || "");
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            const sp = new URLSearchParams();
            const q = value.trim();
            if (q) sp.set("q", q);
            for (const [key, val] of Object.entries(preserve)) {
                if (val && val !== "all") sp.set(key, val);
            }
            const nextUrl = `${basePath}${sp.toString() ? `?${sp.toString()}` : ""}`;
            const currentUrl = `${window.location.pathname}${window.location.search}`;
            if (nextUrl !== currentUrl) {
                router.replace(nextUrl, { scroll: false });
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [value, basePath, preserve, router]);

    const clear = () => {
        setValue("");
        const sp = new URLSearchParams();
        for (const [key, val] of Object.entries(preserve)) {
            if (val && val !== "all") sp.set(key, val);
        }
        router.replace(
            `${basePath}${sp.toString() ? `?${sp.toString()}` : ""}`,
            { scroll: false },
        );
    };

    return (
        <form
            className={`relative min-w-0 ${className}`}
            action={basePath}
            method="GET"
            onSubmit={(e) => e.preventDefault()}
        >
            <Search className="w-4 h-4 text-(--text-muted) absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
                type="text"
                name="q"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={placeholder}
                className={`w-full py-2 pl-10 bg-(--bg-secondary) border border-(--border) rounded-lg text-(--text-primary) focus:border-(--accent) focus:outline-none transition-colors text-sm ${
                    value ? "pr-10" : "pr-4"
                }`}
            />
            {value && (
                <button
                    type="button"
                    onClick={clear}
                    aria-label="Очистить поиск"
                    title="Очистить поиск"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-(--text-muted) hover:text-(--text-primary) hover:bg-(--bg-card) transition-colors"
                >
                    <X className="w-4 h-4" />
                </button>
            )}
        </form>
    );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, X } from "lucide-react";

const AUDIENCES = [
    { value: "all", label: "Все пользователи" },
    { value: "admin", label: "Только администраторы" },
    { value: "worker", label: "Только сотрудники" },
    { value: "client", label: "Только клиенты" },
    { value: "statistics", label: "Только статистика" },
];

export function CreateAnnouncementForm() {
    const router = useRouter();

    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [audiences, setAudiences] = useState<string[]>(["all"]);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const selectedLabels = AUDIENCES.filter((item) =>
        audiences.includes(item.value),
    );

    function toggleAudience(value: string) {
        setAudiences((current) => {
            // «Все пользователи» — отдельный вариант
            if (value === "all") {
                return ["all"];
            }

            // При выборе конкретной аудитории снимаем «Все пользователи»
            const withoutAll = current.filter((item) => item !== "all");

            if (withoutAll.includes(value)) {
                const next = withoutAll.filter((item) => item !== value);

                // Не оставляем пустой выбор
                return next.length > 0 ? next : ["all"];
            }

            return [...withoutAll, value];
        });
    }

    function removeAudience(value: string) {
        setAudiences((current) => {
            const next = current.filter((item) => item !== value);
            return next.length > 0 ? next : ["all"];
        });
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setSaving(true);

        try {
            const response = await fetch("/api/announcements", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title,
                    message,
                    audience: audiences,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                const errorMessage =
                    typeof data?.error === "string"
                        ? data.error
                        : "Проверьте правильность заполнения полей";

                setError(errorMessage);
                return;
            }

            router.push("/admin");
            router.refresh();
        } catch {
            setError("Ошибка сети. Попробуйте ещё раз.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-(--text-primary)">
                    Заголовок
                </label>

                <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    minLength={3}
                    maxLength={200}
                    required
                    className="mt-1 w-full rounded-lg border border-(--border) bg-(--bg-primary) px-3 py-2 text-(--text-primary) outline-none transition-colors focus:border-(--accent)"
                />
            </div>

            <div>
                <label className="block text-sm font-medium text-(--text-primary)">
                    Текст
                </label>

                <textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    minLength={3}
                    maxLength={2000}
                    rows={5}
                    required
                    className="mt-1 w-full rounded-lg border border-(--border) bg-(--bg-primary) px-3 py-2 text-(--text-primary) outline-none transition-colors focus:border-(--accent)"
                />
            </div>

            <div>
                <label className="block text-sm font-medium text-(--text-primary)">
                    Аудитория
                </label>

                <div className="relative mt-1">
                    <button
                        type="button"
                        onClick={() => setDropdownOpen((open) => !open)}
                        aria-expanded={dropdownOpen}
                        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-(--border) bg-(--bg-primary) px-3 py-2 text-left text-sm text-(--text-primary) outline-none transition-colors hover:border-(--accent) focus:border-(--accent)"
                    >
                        <span className="flex flex-1 flex-wrap gap-1.5">
                            {selectedLabels.map((item) => (
                                <span
                                    key={item.value}
                                    className="inline-flex items-center gap-1 rounded-full bg-(--accent)/10 px-2.5 py-1 text-xs font-medium text-(--accent)"
                                >
                                    {item.label}

                                    {item.value !== "all" && (
                                        <span
                                            role="button"
                                            tabIndex={0}
                                            aria-label={`Убрать: ${item.label}`}
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                removeAudience(item.value);
                                            }}
                                            onKeyDown={(event) => {
                                                if (
                                                    event.key === "Enter" ||
                                                    event.key === " "
                                                ) {
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    removeAudience(item.value);
                                                }
                                            }}
                                            className="cursor-pointer rounded-full hover:bg-(--accent)/20"
                                        >
                                            <X size={12} />
                                        </span>
                                    )}
                                </span>
                            ))}
                        </span>

                        <ChevronDown
                            size={18}
                            className={`shrink-0 text-(--text-secondary) transition-transform ${
                                dropdownOpen ? "rotate-180" : ""
                            }`}
                        />
                    </button>

                    {dropdownOpen && (
                        <>
                            <button
                                type="button"
                                aria-label="Закрыть список аудиторий"
                                className="fixed inset-0 z-10 cursor-default"
                                onClick={() => setDropdownOpen(false)}
                            />

                            <div className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-lg border border-(--border) bg-(--bg-card) p-1 shadow-xl">
                                {AUDIENCES.map((item) => {
                                    const checked = audiences.includes(
                                        item.value,
                                    );

                                    return (
                                        <button
                                            key={item.value}
                                            type="button"
                                            onClick={() =>
                                                toggleAudience(item.value)
                                            }
                                            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-(--text-primary) transition-colors hover:bg-(--bg-secondary)"
                                        >
                                            <span
                                                className={`flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                                    checked
                                                        ? "border-(--accent) bg-(--accent) text-white"
                                                        : "border-(--border) bg-transparent"
                                                }`}
                                            >
                                                {checked && (
                                                    <Check
                                                        size={12}
                                                        strokeWidth={3}
                                                    />
                                                )}
                                            </span>

                                            <span>{item.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                <p className="mt-1.5 text-xs text-(--text-secondary)">
                    Можно выбрать несколько групп пользователей.
                </p>
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-(--accent) px-4 py-2 text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
                {saving ? "Сохранение..." : "Создать объявление"}
            </button>
        </form>
    );
}

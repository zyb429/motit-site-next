"use client";

import { useEffect, useState } from "react";
import type { CustomField } from "@puckeditor/core";
import {
    makeFileField,
    type CertificateFileValue,
} from "@/components/puck/CertificateFileField";
import type {
    TestimonialItem,
    TestimonialsProps,
} from "@/components/sections/Testimonials";

type EditorClient = { uuid: string; name: string; avatar: string | null };

let clientsCache: Promise<EditorClient[]> | null = null;

function loadEditorClients(): Promise<EditorClient[]> {
    if (!clientsCache) {
        clientsCache = fetch("/api/admin/clients", { cache: "no-store" })
            .then(async (res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return (await res.json()) as EditorClient[];
            })
            .catch(() => {
                clientsCache = null;
                return [];
            });
    }
    return clientsCache;
}

function ClientPicker({
    value,
    onChange,
}: {
    value: string;
    onChange: (v: string) => void;
}) {
    const [clients, setClients] = useState<EditorClient[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let alive = true;
        loadEditorClients().then((list) => {
            if (!alive) return;
            setClients(list);
            setLoading(false);
        });
        return () => {
            alive = false;
        };
    }, []);

    const missing =
        !loading && !!value && !clients.some((c) => c.uuid === value);

    return (
        <div className="space-y-2">
            <select
                className="w-full rounded border p-2 text-sm"
                value={value}
                disabled={loading}
                onChange={(e) => onChange(e.target.value)}
            >
                <option value="">Произвольный (ввести вручную)</option>
                {clients.map((client) => (
                    <option key={client.uuid} value={client.uuid}>
                        {client.name}
                    </option>
                ))}
                {missing && <option value={value}>Аккаунт не найден</option>}
            </select>
            {value && !missing && (
                <p className="text-xs text-gray-500">
                    Имя и аватар подтягиваются из аккаунта заказчика.
                </p>
            )}
        </div>
    );
}

export const clientPickerField: CustomField<string | undefined> = {
    type: "custom",
    label: "Заказчик из базы",
    render: ({ value, onChange }) => (
        <ClientPicker value={value ?? ""} onChange={onChange} />
    ),
};

export const testimonialFileField = makeFileField(
    "Документ PDF (миниатюра)",
    "testimonials",
) as CustomField<CertificateFileValue | undefined>;

function newTestimonialId() {
    return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Выдаёт каждому отзыву стабильный id (нужен для связки с БД) и подставляет
 * имя и аватар привязанного аккаунта. Вызывается Puck при изменении items.
 */
export async function resolveTestimonialsData<
    T extends { props: TestimonialsProps },
>(data: T, changed: { items?: boolean }): Promise<T> {
    if (!changed.items) return data;

    const clients = await loadEditorClients();
    const seen = new Set<string>();
    let dirty = false;

    const items = (data.props.items ?? []).map((item): TestimonialItem => {
        let next = item;

        if (!next.id || seen.has(next.id)) {
            next = { ...next, id: newTestimonialId() };
            dirty = true;
        }
        seen.add(next.id as string);

        const client = clients.find((c) => c.uuid === next.clientUuid);
        if (
            client &&
            (next.name !== client.name ||
                (client.avatar && next.avatar !== client.avatar))
        ) {
            next = {
                ...next,
                name: client.name,
                avatar: client.avatar || next.avatar,
            };
            dirty = true;
        }

        return next;
    });

    return dirty ? { ...data, props: { ...data.props, items } } : data;
}

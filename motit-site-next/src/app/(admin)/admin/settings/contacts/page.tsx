// src/app/(admin)/admin/settings/contacts/page.tsx
import Link from "next/link";
import { ArrowLeft, Phone } from "lucide-react";
import { getSiteSettings } from "@/lib/db/site-settings";
import { SettingsForm } from "@/components/admin/settings/SettingsForm";
import { updateContacts } from "../actions";

export default async function ContactsSettingsPage() {
    const s = await getSiteSettings();

    // Миграция старого contactEmail в первый элемент нового массива
    const initialEmails = (
        Array.isArray(s.contactEmails) && s.contactEmails.length
            ? s.contactEmails
            : s.contactEmail
              ? [{ email: s.contactEmail }]
              : []
    ) as { email: string; comment?: string }[];

    // Миграция старого contactPhone в первый элемент нового массива
    const initialPhones = (
        Array.isArray(s.contactPhones) && s.contactPhones.length
            ? s.contactPhones
            : s.contactPhone
              ? [{ phone: s.contactPhone }]
              : []
    ) as { phone: string; comment?: string }[];

    const initialAddresses = (
        Array.isArray(s.addresses) && s.addresses.length
            ? s.addresses
            : s.address
              ? [{ address: s.address }]
              : []
    ) as { address: string; comment?: string }[];

    return (
        <div className="flex-1 min-h-0 flex flex-col bg-(--bg-primary) overflow-y-auto">
            <header className="shrink-0 bg-(--bg-card) border-b border-(--border)">
                <div className="px-4 sm:px-6 py-4 max-w-3xl mx-auto w-full">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/admin/settings"
                            className="text-(--text-muted) hover:text-(--text-primary)"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div className="w-12 h-12 bg-(--accent-dim) rounded-lg flex items-center justify-center">
                            <Phone className="w-6 h-6 text-(--accent)" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-(--text-primary)">
                                Контакты
                            </h1>
                            <p className="text-sm text-(--text-secondary)">
                                Email, телефон, адрес, график работы
                            </p>
                        </div>
                    </div>
                </div>
            </header>
            <main className="flex-1 px-4 sm:px-6 py-6 sm:py-8">
                <div className="max-w-3xl mx-auto w-full">
                    <SettingsForm
                        settings={{
                            ...s,
                            contactEmails: initialEmails,
                            contactPhones: initialPhones,
                            addresses: initialAddresses,
                        }}
                        action={updateContacts}
                        fields={[
                            {
                                kind: "emails",
                                name: "contactEmails",
                                label: "Email",
                            },
                            {
                                kind: "phones",
                                name: "contactPhones",
                                label: "Телефоны",
                            },
                            {
                                kind: "addresses",
                                name: "addresses",
                                label: "Адреса",
                            },
                            {
                                kind: "schedule",
                                name: "workHours",
                                label: "График работы",
                            },
                        ]}
                    />
                </div>
            </main>
        </div>
    );
}

import Link from "next/link";
import { ArrowLeft, Share2 } from "lucide-react";

import { getSiteSettings } from "@/lib/db/site-settings";
import { prisma } from "@/lib/prisma";
import { mergeSocialOptions } from "@/lib/social-options";

import { SettingsForm } from "@/components/admin/settings/SettingsForm";
import { SocialOptionsForm } from "@/components/admin/settings/SocialOptionsForm";

import { updateSocial } from "../actions";

export default async function SocialSettingsPage() {
    const [settings, socialOptionsRow] = await Promise.all([
        getSiteSettings(),
        prisma.globalSettings.findUnique({
            where: { key: "social_options" },
        }),
    ]);

    const socialOptions = mergeSocialOptions(socialOptionsRow?.value);

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-(--bg-primary)">
            <header className="shrink-0 border-b border-(--border) bg-(--bg-card)">
                <div className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/admin/settings"
                            aria-label="Назад к настройкам"
                            className="rounded-lg p-2 text-(--text-muted) transition hover:bg-(--bg-secondary) hover:text-(--text-primary)"
                        >
                            <ArrowLeft className="size-5" />
                        </Link>

                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--accent-dim)">
                            <Share2 className="size-5 text-(--accent)" />
                        </div>

                        <div className="min-w-0">
                            <h1 className="text-xl font-bold text-(--text-primary)">
                                Социальные сети
                            </h1>
                            <p className="text-sm text-(--text-secondary)">
                                Ссылки, платформы и логотипы.
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 sm:py-8">
                <div className="mx-auto w-full max-w-3xl space-y-10">
                    <section>
                        <div className="mb-3">
                            <h2 className="text-base font-semibold text-(--text-primary)">
                                Ссылки на социальные сети
                            </h2>
                            <p className="mt-1 text-xs text-(--text-muted)">
                                Ссылки, которые используются в настройках сайта.
                            </p>
                        </div>

                        <SettingsForm
                            settings={settings}
                            action={updateSocial}
                            fields={[
                                {
                                    kind: "social",
                                    name: "socialLinks",
                                    label: "Ссылки",
                                },
                            ]}
                        />
                    </section>

                    <section>
                        <div className="mb-3">
                            <h2 className="text-base font-semibold text-(--text-primary)">
                                Каталог платформ и логотипов
                            </h2>
                            <p className="mt-1 text-xs leading-relaxed text-(--text-muted)">
                                Управляйте встроенными и пользовательскими
                                платформами. Загруженные логотипы автоматически
                                используются в выборе социальных сетей редактора
                                футера.
                            </p>
                        </div>

                        <SocialOptionsForm
                            siteId={settings.id}
                            initial={socialOptions}
                        />
                    </section>
                </div>
            </main>
        </div>
    );
}

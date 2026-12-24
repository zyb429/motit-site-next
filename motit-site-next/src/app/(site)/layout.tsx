
import { getPuckDoc } from "@/lib/db/puck";
import { getSiteSettings } from "@/lib/db/site-settings";
import { prisma } from "@/lib/prisma";
import { mergeSocialOptions } from "@/lib/social-options";
import { createSitePalette } from "@/lib/theme";

import { SitePuckRenderer } from "@/components/site/SitePuckRenderer";
import { HeaderBlock } from "@/components/puck/HeaderBlock";
import DraftModeIndicator from "@/components/DraftModeIndicator";

export default async function SiteLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [header, footer, settings, socialRow] = await Promise.all([
        getPuckDoc("puck_header"),
        getPuckDoc("puck_footer"),
        getSiteSettings(),
        prisma.globalSettings.findUnique({
            where: { key: "social_options" },
        }),
    ]);

    const socialOptions = mergeSocialOptions(socialRow?.value);

    const puckProps = header?.content?.[0]?.props ?? {};

    const headerProps = {
        ...puckProps,
        logoText: puckProps.logoText || settings.siteName,
        logoHref: puckProps.logoHref || "/",
        logoLightUrl:
            puckProps.logoLightUrl || settings.logoLightUrl || undefined,
        logoDarkUrl:
            puckProps.logoDarkUrl || settings.logoDarkUrl || undefined,
        nav: puckProps.nav || [
            { label: "Главная", href: "/" },
            { label: "Блог", href: "/blog" },
            { label: "О нас", href: "/#about" },
            { label: "Направления", href: "/#directions" },
            { label: "Контакты", href: "/#contact" },
        ],
        ctaLabel: puckProps.ctaLabel || "Связаться",
        ctaHref: puckProps.ctaHref || "/#directions",
        ctaEnabled: puckProps.ctaEnabled ?? true,
    };

    const palette = createSitePalette(settings.accentColor);

    return (
        <div
            className="site-root min-h-screen bg-(--bg-primary) text-(--text-primary) transition-colors duration-300"
            style={palette as React.CSSProperties}
        >
            <HeaderBlock {...headerProps} />

            <main className="min-h-screen">{children}</main>

            <DraftModeIndicator />

            <SitePuckRenderer
                kind="footer"
                data={footer}
                socialOptions={socialOptions}
            />
        </div>
    );
}

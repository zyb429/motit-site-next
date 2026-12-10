// src/app/(site)/layout.tsx
import { getPuckDoc } from "@/lib/db/puck";
import { getSiteSettings } from "@/lib/db/site-settings";
import { SitePuckRenderer } from "@/components/site/SitePuckRenderer";
import { HeaderBlock } from "@/components/puck/HeaderBlock";
import DraftModeIndicator from "@/components/DraftModeIndicator";
import ScrollToTop from "@/components/site/ScrollToTop";

export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [header, footer, settings] = await Promise.all([
    getPuckDoc("puck_header"),
    getPuckDoc("puck_footer"),
    getSiteSettings(),
  ]);

  const puckProps = header?.content?.[0]?.props ?? {};

  const headerProps = {
    ...puckProps,
    logoText: puckProps.logoText || settings.siteName,
    logoHref: puckProps.logoHref || "/",
    logoLightUrl: puckProps.logoLightUrl || settings.logoLightUrl || undefined,
    logoDarkUrl: puckProps.logoDarkUrl || settings.logoDarkUrl || undefined,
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

  return (
    <div className="site-root bg-(--bg-primary) text-(--text-primary) min-h-screen transition-colors duration-300">
      <HeaderBlock {...headerProps} />
      <main className="min-h-screen">{children}</main>
      <DraftModeIndicator />
      <SitePuckRenderer kind="footer" data={footer} />
      <ScrollToTop />
    </div>
  );
}

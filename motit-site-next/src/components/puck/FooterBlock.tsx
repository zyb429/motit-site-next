// src/components/puck/FooterBlock.tsx
"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState, type CSSProperties } from "react";
import {
  Phone,
  Mail,
  MapPin,
  User,
  Headphones,
  Send,
  Github,
  Youtube,
  MessageCircle,
  Globe,
  Linkedin,
  Twitter,
  Instagram,
  Facebook,
  Twitch,
  Rss,
  Moon,
  Sun,
  ArrowUp,
  type LucideIcon,
} from "lucide-react";
import { CUSTOM_SOCIAL_VALUE } from "@/lib/social-options";
import { Container } from "@/components/ui";

type FooterLink = { label: string; href: string; external: boolean };
type FooterContact = {
  icon: "phone" | "mail" | "map-pin" | "user";
  text: string;
  href: string;
};
type FooterSupport = {
  enabled: boolean;
  text: string;
  button_label: string;
  button_href: string;
  button_icon: boolean;
};
type FooterSocial = {
  name: string;
  href: string;
  customName?: string;
  customIcon?: string;
  icon?: string;
};
type LogoImage = string | { url: string } | null | undefined;

export type FooterBlockProps = {
  logoText: string;
  logoHref: string;
  logoImageUrl: LogoImage;
  description: string;
  columns: Array<{
    title: string;
    type: "links" | "contacts" | "support";
    links: FooterLink[];
    contacts: FooterContact[];
    support?: FooterSupport;
  }>;
  social: FooterSocial[];
  copyright: string;
  credit?: string;
  // Новые необязательные поля оформления. Без них вид прежний.
  variant?: "classic" | "compact" | "centered";
  socialStyle?: "square" | "circle" | "ghost";
  showThemeToggle?: boolean;
  showBackToTop?: boolean;
  backToTopSize?: number;
  backToTopPosition?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  backToTopOffsetX?: number;
  backToTopOffsetY?: number;
  // Служебный контекст Puck: в редакторе isEditing=true
  puck?: { isEditing?: boolean };
};

const CONTACT_ICONS: Record<FooterContact["icon"], LucideIcon> = {
  phone: Phone,
  mail: Mail,
  "map-pin": MapPin,
  user: User,
};

const SOCIAL_ICONS: Record<string, LucideIcon> = {
  telegram: Send,
  vk: MessageCircle,
  youtube: Youtube,
  github: Github,
  linkedin: Linkedin,
  support: Headphones,
  twitter: Twitter,
  x: Twitter,
  instagram: Instagram,
  facebook: Facebook,
  twitch: Twitch,
  rss: Rss,
};

const resolveLogoUrl = (logo: LogoImage) =>
  !logo ? "" : typeof logo === "string" ? logo : (logo.url ?? "");

export function FooterBlock(props: FooterBlockProps) {
  const logoUrl = resolveLogoUrl(props.logoImageUrl);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [backToTopVisible, setBackToTopVisible] = useState(false);

  // Кнопка «Наверх» появляется после первого шага прокрутки вниз
  useEffect(() => {
    const onScroll = () => setBackToTopVisible(window.scrollY > 100);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const variant = props.variant ?? "classic";
  const isCompact = variant === "compact";
  const isCentered = variant === "centered";
  const socialStyle = props.socialStyle ?? "square";
  const showThemeToggle = props.showThemeToggle !== false;
  const showBackToTop = props.showBackToTop === true;
  const backToTopSize = props.backToTopSize ?? 48;
  const backToTopPosition = props.backToTopPosition ?? "bottom-right";
  const backToTopOffsetX = props.backToTopOffsetX ?? 24;
  const backToTopOffsetY = props.backToTopOffsetY ?? 24;
  // В редакторе кнопка видна всегда (для настройки), на сайте — по прокрутке
  const isEditing = props.puck?.isEditing === true;
  const backToTopShown = isEditing || backToTopVisible;

  const backToTopStyle: CSSProperties = {
    width: backToTopSize,
    height: backToTopSize,
    ...(backToTopPosition === "bottom-right"
      ? { right: backToTopOffsetX, bottom: backToTopOffsetY }
      : backToTopPosition === "bottom-left"
        ? { left: backToTopOffsetX, bottom: backToTopOffsetY }
        : backToTopPosition === "top-right"
          ? { right: backToTopOffsetX, top: backToTopOffsetY }
          : { left: backToTopOffsetX, top: backToTopOffsetY }),
  };

  const socialClass =
    socialStyle === "circle"
      ? "w-9 h-9 rounded-full flex items-center justify-center transition-all duration-150 hover:-translate-y-0.5 bg-(--accent-dim) text-(--accent) border border-(--border) hover:border-(--border-hover)"
      : socialStyle === "ghost"
        ? "w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-150 hover:-translate-y-0.5 text-(--text-muted) hover:text-(--accent)"
        : "w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-150 hover:-translate-y-0.5 bg-(--accent-dim) text-(--accent) border border-(--border) hover:border-(--border-hover)";

  // Избегаем ошибки гидратации при чтении темы
  useEffect(() => {
    setMounted(true); /* eslint-disable-line react-hooks/set-state-in-effect -- намеренная синхронизация состояния */
  }, []);

  return (
    <footer className="border-t border-(--border) bg-(--bg-secondary) text-(--text-secondary) transition-colors duration-300">
      <Container>
        <div className={isCompact ? "py-8 sm:py-10" : "py-12 sm:py-14"}>
          <div
            className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 items-start w-full ${
              isCompact ? "gap-6" : "gap-10"
            }`}
          >
            {/* Бренд */}
            <div
              className={`min-w-0 ${isCentered ? "flex flex-col items-center text-center" : ""}`}
            >
              <Link
                href={props.logoHref || "/"}
                className="inline-flex items-center gap-3 group"
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={props.logoText || "Логотип"}
                    className="h-10 w-auto object-contain"
                  />
                ) : (
                  <span className="text-xl font-bold tracking-tight text-(--text-primary)">
                    {props.logoText}
                  </span>
                )}
              </Link>

              {props.description && (
                <p className="mt-4 text-sm leading-relaxed text-(--text-muted)">
                  {props.description}
                </p>
              )}

              {(props.social || []).length > 0 && (
                <div
                  className={`mt-5 flex flex-wrap gap-2 ${isCentered ? "justify-center" : ""}`}
                >
                  {(props.social || []).map((s, i) => {
                    const isCustom = s.name === CUSTOM_SOCIAL_VALUE;
                    const Icon = SOCIAL_ICONS[s.name?.toLowerCase()] ?? Globe;
                    const label = isCustom ? s.customName || "Соцсеть" : s.name;
                    const iconUrl = s.customIcon || s.icon;

                    return (
                      <a
                        key={`${s.name}-${i}`}
                        href={s.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={label}
                        title={label}
                        className={socialClass}
                      >
                        {iconUrl ? (
                          <img
                            src={iconUrl}
                            alt={label}
                            className="w-4 h-4 object-contain"
                          />
                        ) : (
                          <Icon size={16} />
                        )}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Колонки */}
            {(props.columns || []).map((col, ci) => (
              <div key={ci} className={`min-w-0 ${isCentered ? "text-center" : ""}`}>
                {col.title && (
                  <h3 className="text-xs font-semibold uppercase tracking-wider mb-4 text-(--text-primary)">
                    {col.title}
                  </h3>
                )}

                {col.type === "links" && (
                  <ul className="space-y-2.5">
                    {(col.links || []).map((l, li) => (
                      <li key={li}>
                        <a
                          href={l.href}
                          target={l.external ? "_blank" : undefined}
                          rel={l.external ? "noreferrer" : undefined}
                          className="text-sm transition-colors duration-150 hover:text-(--accent) text-(--text-muted)"
                        >
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                {col.type === "contacts" && (
                  <ul className="space-y-3">
                    {(col.contacts || []).map((c, ci2) => {
                      const Icon = CONTACT_ICONS[c.icon] ?? Phone;
                      return (
                        <li key={ci2}>
                          <a
                            href={c.href}
                            className={`flex items-start gap-3 text-sm transition-colors duration-150 hover:text-(--accent) text-(--text-muted) ${isCentered ? "justify-center" : ""}`}
                          >
                            <Icon
                              size={16}
                              className="mt-0.5 flex-shrink-0 text-(--accent)"
                            />
                            <span>{c.text}</span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {col.type === "support" && col.support?.enabled && (
                  <div className="rounded-xl p-4 bg-(--accent-dim) border border-(--border)">
                    {col.support.text && (
                      <p className="text-xs leading-relaxed mb-3 text-(--text-secondary)">
                        {col.support.text}
                      </p>
                    )}
                    {col.support.button_label && (
                      <a
                        href={col.support.button_href || "#"}
                        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-opacity duration-150 hover:opacity-90 bg-(--accent) text-(--bg-primary)"
                      >
                        {col.support.button_icon && <Headphones size={14} />}
                        {col.support.button_label}
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </Container>

      <div className="border-t border-(--border)">
        <Container>
          <div className="py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <p className="text-xs text-(--text-muted)">
                {props.copyright || ""}
              </p>
              {props.credit && (
                <p className="text-xs text-(--text-muted) opacity-70">
                  {props.credit}
                </p>
              )}
            </div>

            {/* Переключатель темы */}
            <div className="flex items-center gap-4">
              {mounted && showThemeToggle && (
                <button
                  type="button"
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  className="flex items-center gap-2 text-xs font-medium transition-colors text-(--text-muted) hover:text-(--accent)"
                >
                  {theme === "dark" ? (
                    <>
                      <Sun size={14} /> Светлая тема
                    </>
                  ) : (
                    <>
                      <Moon size={14} /> Тёмная тема
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </Container>
      </div>

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Наверх"
          title="Наверх"
          style={backToTopStyle}
          className={`fixed z-40 flex items-center justify-center rounded-full bg-(--accent) text-(--bg-primary) shadow-lg transition-all duration-300 hover:scale-110 hover:shadow-xl ${
            backToTopShown
              ? "opacity-100 translate-y-0"
              : "pointer-events-none opacity-0 translate-y-3"
          }`}
        >
          <ArrowUp size={Math.round(backToTopSize * 0.42)} />
        </button>
      )}
    </footer>
  );
}

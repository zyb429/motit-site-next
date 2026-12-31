"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import {
    useEffect,
    useState,
    useSyncExternalStore,
    type CSSProperties,
} from "react";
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

import { CUSTOM_SOCIAL_VALUE, type SocialOption } from "@/lib/social-options";

import { Container } from "@/components/ui";

type FooterLink = {
    label: string;
    href: string;
    external: boolean;
};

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

    /**
     * Каталог платформ передаётся из createFooterConfig.
     * Не является редактируемым полем Puck — источник данных находится
     * в globalSettings.social_options.
     */
    socialOptions?: SocialOption[];

    variant?: "classic" | "compact" | "centered";
    socialStyle?: "square" | "circle" | "ghost";
    showThemeToggle?: boolean;
    showBackToTop?: boolean;
    backToTopSize?: number;
    backToTopPosition?:
        "bottom-right" | "bottom-left" | "top-right" | "top-left";
    backToTopOffsetX?: number;
    backToTopOffsetY?: number;

    puck?: {
        isEditing?: boolean;
    };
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

const subscribeMounted = () => () => {};

const getMountedSnapshot = () => true;
const getServerMountedSnapshot = () => false;

export function FooterBlock(props: FooterBlockProps) {
    const logoUrl = resolveLogoUrl(props.logoImageUrl);

    const { theme, setTheme } = useTheme();

    const [backToTopVisible, setBackToTopVisible] = useState(false);

    const mounted = useSyncExternalStore(
        subscribeMounted,
        getMountedSnapshot,
        getServerMountedSnapshot,
    );

    useEffect(() => {
        const onScroll = () => {
            setBackToTopVisible(window.scrollY > 100);
        };

        onScroll();

        window.addEventListener("scroll", onScroll, {
            passive: true,
        });

        return () => {
            window.removeEventListener("scroll", onScroll);
        };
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

    const isEditing = props.puck?.isEditing === true;
    const backToTopShown = isEditing || backToTopVisible;

    const backToTopStyle: CSSProperties = {
        width: backToTopSize,
        height: backToTopSize,
        ...(backToTopPosition === "bottom-right"
            ? {
                  right: backToTopOffsetX,
                  bottom: backToTopOffsetY,
              }
            : backToTopPosition === "bottom-left"
              ? {
                    left: backToTopOffsetX,
                    bottom: backToTopOffsetY,
                }
              : backToTopPosition === "top-right"
                ? {
                      right: backToTopOffsetX,
                      top: backToTopOffsetY,
                  }
                : {
                      left: backToTopOffsetX,
                      top: backToTopOffsetY,
                  }),
    };

    const socialClass =
        socialStyle === "circle"
            ? "flex size-9 items-center justify-center rounded-full border border-(--border) bg-(--accent-dim) text-(--accent) transition-all duration-150 hover:-translate-y-0.5 hover:border-(--border-hover)"
            : socialStyle === "ghost"
              ? "flex size-9 items-center justify-center rounded-lg text-(--text-muted) transition-all duration-150 hover:-translate-y-0.5 hover:text-(--accent)"
              : "flex size-9 items-center justify-center rounded-lg border border-(--border) bg-(--accent-dim) text-(--accent) transition-all duration-150 hover:-translate-y-0.5 hover:border-(--border-hover)";

    return (
        <footer className="border-t border-(--border) bg-(--bg-secondary) text-(--text-secondary) transition-colors duration-300">
            <Container>
                <div className={isCompact ? "py-8 sm:py-10" : "py-12 sm:py-14"}>
                    <div
                        className={[
                            "grid w-full grid-cols-1 items-start md:grid-cols-2 lg:grid-cols-4",
                            isCompact ? "gap-6" : "gap-10",
                        ].join(" ")}
                    >
                        {/* Бренд */}
                        <div
                            className={`min-w-0 ${
                                isCentered
                                    ? "flex flex-col items-center text-center"
                                    : ""
                            }`}
                        >
                            <Link
                                href={props.logoHref || "/"}
                                className="group inline-flex items-center gap-3"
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
                                    className={`mt-5 flex flex-wrap gap-2 ${
                                        isCentered ? "justify-center" : ""
                                    }`}
                                >
                                    {(props.social || []).map(
                                        (social, index) => {
                                            const isCustom =
                                                social.name ===
                                                CUSTOM_SOCIAL_VALUE;

                                            const platform =
                                                props.socialOptions?.find(
                                                    (option) =>
                                                        option.value ===
                                                        social.name,
                                                );

                                            const Icon =
                                                SOCIAL_ICONS[
                                                    social.name?.toLowerCase()
                                                ] ?? Globe;

                                            const label = isCustom
                                                ? social.customName || "Соцсеть"
                                                : platform?.label ||
                                                  social.name;

                                            /*
                                             * Для пользовательской платформы берём её собственную
                                             * иконку. Для стандартной — актуальную из каталога.
                                             *
                                             * Если платформы нет в каталоге (например, старая
                                             * запись), используем сохранённую иконку элемента.
                                             */
                                            const iconUrl = isCustom
                                                ? social.customIcon ||
                                                  social.icon
                                                : platform
                                                  ? platform.icon
                                                  : social.icon;

                                            return (
                                                <a
                                                    key={`${social.name}-${index}`}
                                                    href={social.href || "#"}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    aria-label={label}
                                                    title={label}
                                                    className={socialClass}
                                                >
                                                    {iconUrl ? (
                                                        <img
                                                            src={iconUrl}
                                                            alt=""
                                                            aria-hidden="true"
                                                            loading="lazy"
                                                            className="size-4 object-contain"
                                                        />
                                                    ) : (
                                                        <Icon
                                                            size={16}
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </a>
                                            );
                                        },
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Колонки */}
                        {(props.columns || []).map((column, columnIndex) => (
                            <div
                                key={columnIndex}
                                className={`min-w-0 ${
                                    isCentered ? "text-center" : ""
                                }`}
                            >
                                {column.title && (
                                    <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-(--text-primary)">
                                        {column.title}
                                    </h3>
                                )}

                                {column.type === "links" && (
                                    <ul className="space-y-2.5">
                                        {(column.links || []).map(
                                            (link, linkIndex) => (
                                                <li key={linkIndex}>
                                                    <a
                                                        href={link.href}
                                                        target={
                                                            link.external
                                                                ? "_blank"
                                                                : undefined
                                                        }
                                                        rel={
                                                            link.external
                                                                ? "noreferrer"
                                                                : undefined
                                                        }
                                                        className="text-sm text-(--text-muted) transition-colors duration-150 hover:text-(--accent)"
                                                    >
                                                        {link.label}
                                                    </a>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                )}

                                {column.type === "contacts" && (
                                    <ul className="space-y-3">
                                        {(column.contacts || []).map(
                                            (contact, contactIndex) => {
                                                const Icon =
                                                    CONTACT_ICONS[
                                                        contact.icon
                                                    ] ?? Phone;

                                                return (
                                                    <li key={contactIndex}>
                                                        <a
                                                            href={
                                                                contact.href ||
                                                                undefined
                                                            }
                                                            className={`flex items-start gap-3 text-sm text-(--text-muted) transition-colors duration-150 hover:text-(--accent) ${
                                                                isCentered
                                                                    ? "justify-center"
                                                                    : ""
                                                            }`}
                                                        >
                                                            <Icon
                                                                size={16}
                                                                className="mt-0.5 shrink-0 text-(--accent)"
                                                            />
                                                            <span>
                                                                {contact.text}
                                                            </span>
                                                        </a>
                                                    </li>
                                                );
                                            },
                                        )}
                                    </ul>
                                )}

                                {column.type === "support" &&
                                    column.support?.enabled && (
                                        <div className="rounded-xl border border-(--border) bg-(--accent-dim) p-4">
                                            {column.support.text && (
                                                <p className="mb-3 text-xs leading-relaxed text-(--text-secondary)">
                                                    {column.support.text}
                                                </p>
                                            )}

                                            {column.support.button_label && (
                                                <a
                                                    href={
                                                        column.support
                                                            .button_href || "#"
                                                    }
                                                    className="inline-flex items-center gap-2 rounded-lg bg-(--accent) px-3 py-2 text-xs font-medium text-(--bg-primary) transition-opacity duration-150 hover:opacity-90"
                                                >
                                                    {column.support
                                                        .button_icon && (
                                                        <Headphones size={14} />
                                                    )}
                                                    {
                                                        column.support
                                                            .button_label
                                                    }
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
                    <div className="flex flex-col items-center justify-between gap-4 py-4 sm:flex-row">
                        <div className="flex flex-col items-center gap-4 sm:flex-row">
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
                                    onClick={() =>
                                        setTheme(
                                            theme === "dark" ? "light" : "dark",
                                        )
                                    }
                                    className="flex items-center gap-2 text-xs font-medium text-(--text-muted) transition-colors hover:text-(--accent)"
                                >
                                    {theme === "dark" ? (
                                        <>
                                            <Sun size={14} />
                                            Светлая тема
                                        </>
                                    ) : (
                                        <>
                                            <Moon size={14} />
                                            Тёмная тема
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
                    onClick={() =>
                        window.scrollTo({
                            top: 0,
                            behavior: "smooth",
                        })
                    }
                    aria-label="Наверх"
                    title="Наверх"
                    style={backToTopStyle}
                    className={`fixed z-40 flex items-center justify-center rounded-full bg-(--accent) text-(--bg-primary) shadow-lg transition-all duration-300 hover:scale-110 hover:shadow-xl ${
                        backToTopShown
                            ? "translate-y-0 opacity-100"
                            : "pointer-events-none translate-y-3 opacity-0"
                    }`}
                >
                    <ArrowUp size={Math.round(backToTopSize * 0.42)} />
                </button>
            )}
        </footer>
    );
}

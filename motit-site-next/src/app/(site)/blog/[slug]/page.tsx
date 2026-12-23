import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getPostBySlugPrisma, getPostsPrisma } from "@/lib/db/posts";
import { BlogPostActions } from "@/components/blog/BlogPostActions";
import { Calendar, User, Clock, ArrowLeft, Tag } from "lucide-react";
import { getSafeImageUrl } from "@/lib/images";
import { getSiteSettings } from "@/lib/db/site-settings";
import { formatDate } from "@/lib/format-date";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { generateHTML } from "@tiptap/html";
import StarterKit from "@tiptap/starter-kit";
import ImageExtension from "@tiptap/extension-image";
import type { JSONContent } from "@tiptap/core";
import { TextAlign } from "@tiptap/extension-text-align";
import { Typography } from "@tiptap/extension-typography";
import { Highlight } from "@tiptap/extension-highlight";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import "./post-content.scss";
import { CustomBlockquote } from "@/components/tiptap-node/blockquote-node/blockquote-extension";
import { TableKit } from "@tiptap/extension-table";
import * as cheerio from "cheerio";
import { lowlight } from "@/lib/lowlight";
import { toHtml } from "hast-util-to-html";
import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import { CodeBlockCopyHandler } from "@/components/blog/CodeBlockCopyHandler";
import { SaveButton } from "@/components/blog/SaveButton";

// ISR: страница перегенерируется раз в 60 секунд.
// На сборке пре-рендерим только первые 20 постов — остальные генерируются
// по запросу (dynamicParams = true). Так мы не упираемся в пул соединений
// MySQL при 11 воркерах Next.js.
export const revalidate = 60;
export const dynamicParams = true;

const TIPTAP_EXTENSIONS = [
    StarterKit.configure({
        blockquote: false,
        codeBlock: false,
        link: {
            openOnClick: false,
            HTMLAttributes: { class: "text-(--accent) hover:opacity-80" },
        },
    }),
    CodeBlockLowlight.configure({
        lowlight,
        defaultLanguage: "plaintext",
    }),
    CustomBlockquote,
    TableKit.configure({ table: { resizable: true } }),
    ImageExtension,
    TaskList,
    TaskItem.configure({ nested: true }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Typography,
    Highlight.configure({ multicolor: true }),
    Superscript,
    Subscript,
];

interface BlogPostPageProps {
    params: Promise<{ slug: string }>;
    searchParams?:
        | Promise<{
              search?: string;
              category?: string | string[];
              page?: string;
              view?: string;
          }>
        | undefined;
}

export async function generateStaticParams() {
    try {
        const posts = await getPostsPrisma({ status: "published", take: 20 });
        return posts
            .filter((p) => p.slug)
            .map((p) => ({ slug: p.slug as string }));
    } catch (error) {
        console.error("Error generating static params:", error);
        return [];
    }
}

export async function generateMetadata({
    params,
}: BlogPostPageProps): Promise<Metadata> {
    try {
        const { slug } = await params;
        const post = await getPostBySlugPrisma(slug, { withContent: true });

        if (!post) return { title: "Пост не найден" };

        return {
            title: post.meta_title || post.title || "Пост",
            description: post.meta_description || post.excerpt || "",
            robots:
                post.post_status === "draft"
                    ? "noindex, nofollow"
                    : "index, follow",
            openGraph: {
                title: post.meta_title || post.title || "Пост",
                description: post.meta_description || post.excerpt || "",
                type: "article",
                publishedTime: post.publishedAt || undefined,
            },
        };
    } catch (error) {
        console.error("Error generating metadata:", error);
        return { title: "Пост не найден" };
    }
}

function highlightCodeBlocks(html: string): string {
    if (!html) return html;
    const $ = cheerio.load(html);

    $("pre").each((_, pre) => {
        const $pre = $(pre);
        const $code = $pre.find("code");
        if (!$code.length) return;

        const className = $code.attr("class") || "";
        const lang =
            className.replace("language-", "").split(" ")[0] || "plaintext";

        const code = $code
            .text()
            .replace(/\u200B/g, "")
            .replace(/\u2018/g, "'")
            .replace(/\u2019/g, "'")
            .replace(/\u201C/g, '"')
            .replace(/\u201D/g, '"');

        try {
            const result = lowlight.highlight(lang, code);
            $code.html(toHtml(result));
            $code.addClass("hljs");
        } catch {
            $code.text(code);
            $code.addClass("hljs");
        }

        $code.addClass("code-block-content");

        const $wrapper = $('<div class="code-block-wrapper"></div>');
        const $header = $(
            `<div class="code-block-header">
        <span class="code-block-lang">${lang}</span>
        <button type="button" class="code-block-copy" aria-label="Копировать код" title="Копировать код">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
      </div>`,
        );
        $pre.wrap($wrapper);
        $pre.before($header);
    });

    return $.html();
}

function renderTiptapContent(raw: unknown): string {
    if (!raw) return "";

    try {
        let json: JSONContent | null = null;

        if (typeof raw === "string") {
            const trimmed = raw.trim();
            if (!trimmed) return "";
            if (trimmed.startsWith("<")) return trimmed;
            try {
                json = JSON.parse(trimmed);
            } catch {
                return "";
            }
        } else if (typeof raw === "object") {
            json = raw as JSONContent;
        }

        if (!json) return "";

        if (Array.isArray(json)) {
            console.warn(
                "[blog] Обнаружен контент в формате Slate — рендеринг пропущен. " +
                    "Пересохраните пост в новом редакторе.",
            );
            return "";
        }

        if (json.type !== "doc" && !json.content) {
            return "";
        }

        return highlightCodeBlocks(generateHTML(json, TIPTAP_EXTENSIONS));
    } catch (error) {
        console.error("[blog] Failed to render Tiptap content:", error);
        return "";
    }
}

function extractPlainText(raw: unknown): string {
    if (!raw) return "";

    try {
        let json: JSONContent | null = null;

        if (typeof raw === "string") {
            const trimmed = raw.trim();
            if (trimmed.startsWith("<")) {
                return trimmed.replace(/<[^>]*>/g, " ");
            }
            try {
                json = JSON.parse(trimmed);
            } catch {
                return trimmed;
            }
        } else if (typeof raw === "object" && !Array.isArray(raw)) {
            json = raw as JSONContent;
        }

        if (!json || Array.isArray(json)) return "";

        const walk = (node: JSONContent): string => {
            if (node.type === "text" && typeof node.text === "string") {
                return node.text;
            }
            if (!node.content) return "";
            return node.content.map(walk).join(" ");
        };

        return walk(json);
    } catch {
        return "";
    }
}

export default async function BlogPostPage({
    params,
    searchParams = Promise.resolve({}),
}: BlogPostPageProps) {
    const { slug } = await params;
    const safeSlug = typeof slug === "string" ? slug : String(slug || "");

    let searchQuery = "";
    let categorySlugs: string[] = [];
    let pageParam = "";
    let viewParam = "";

    try {
        const sp = (await searchParams) as
            | {
                  search?: string;
                  category?: string | string[];
                  page?: string;
                  view?: string;
              }
            | undefined;
        if (sp && typeof sp === "object") {
            searchQuery = sp.search || "";
            if (sp.category) {
                categorySlugs = Array.isArray(sp.category)
                    ? sp.category
                    : [sp.category];
            }
            if (sp.page) pageParam = String(sp.page);
            if (sp.view) viewParam = String(sp.view);
        }
    } catch {
        // ignore
    }

    const post = await getPostBySlugPrisma(safeSlug, { withContent: true });

    if (!post) notFound();

    const settings = await getSiteSettings();
    const tz = settings?.timezone ?? "Europe/Minsk";
    const locale = (settings?.siteLocale ?? "ru") as "ru" | "en" | "be";
    const dateOpts = {
        day: "numeric" as const,
        month: "long" as const,
        year: "numeric" as const,
    };

    const categories = post.categories;

    const rawContent = (post as { content?: unknown }).content ?? null;
    const htmlContent = renderTiptapContent(rawContent);

    const getReadingTime = () => {
        const text = extractPlainText(rawContent) || post.excerpt || "";
        const words = text.trim().split(/\s+/).filter(Boolean).length;
        const minutes = Math.ceil(words / 200);
        return minutes > 0 ? minutes : 1;
    };

    const readingTime = getReadingTime();

    // URL листинга с сохранением фильтров — для кнопки «Назад к новостям».
    const getBackUrl = () => {
        const p = new URLSearchParams();
        if (searchQuery) p.set("search", searchQuery);
        if (categorySlugs.length > 0)
            categorySlugs.forEach((s) => p.append("category", s));
        if (pageParam) p.set("page", pageParam);
        if (viewParam) p.set("view", viewParam);
        const qs = p.toString();
        return `/blog${qs ? `?${qs}` : ""}`;
    };

    // Канонический URL самого поста — для шаринга.
    // Не зависит от фильтров листинга и не использует хрупкий .replace().
    const postPath = `/blog/${safeSlug}`;
    const siteBase = (process.env.NEXT_PUBLIC_SITE_URL ?? "")
        .trim()
        .replace(/\/+$/, "");
    const shareUrl = siteBase ? `${siteBase}${postPath}` : postPath;

    return (
        <main className="min-h-screen bg-(--bg-primary) py-8 md:py-12 transition-colors duration-300">
            <article className="container mx-auto px-4 max-w-3xl">
                <Link
                    href={getBackUrl()}
                    className="inline-flex items-center gap-1.5 text-sm text-(--text-secondary) hover:text-(--accent) transition-colors mb-6"
                >
                    <ArrowLeft size={16} />
                    Назад к новостям
                </Link>

                <header className="mb-8">
                    {categories.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-3">
                            {categories.map((cat) => (
                                <Link
                                    key={cat.id}
                                    href={`/blog?category=${cat.slug}`}
                                    className="text-xs font-medium text-(--accent) bg-(--accent-dim) px-3 py-1 rounded-full hover:bg-(--accent)/20 transition-colors"
                                >
                                    {cat.name}
                                </Link>
                            ))}
                        </div>
                    )}

                    <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-(--text-primary) leading-tight tracking-tight mb-4">
                        {post.title}
                    </h1>

                    <div className="flex flex-wrap items-center gap-4 text-sm text-(--text-secondary)">
                        {post.authors.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                {post.authors.map((person, index) => (
                                    <span
                                        key={`${person.id}-${person.role}`}
                                        className="flex items-center gap-1.5"
                                    >
                                        {(() => {
                                            const avatarSrc = getSafeImageUrl(
                                                person.avatar_url,
                                            );

                                            return avatarSrc ? (
                                                <Image
                                                    src={avatarSrc}
                                                    alt={
                                                        person.full_name ||
                                                        person.username
                                                    }
                                                    width={20}
                                                    height={20}
                                                    className="w-5 h-5 rounded-full object-cover"
                                                />
                                            ) : (
                                                <User
                                                    size={14}
                                                    className="text-(--accent)"
                                                />
                                            );
                                        })()}

                                        <Link
                                            href={`/authors/${person.username}`}
                                            className="hover:text-(--accent) transition-colors"
                                        >
                                            {person.full_name ||
                                                person.username}
                                        </Link>

                                        {index < post.authors.length - 1 && (
                                            <span className="text-[var(--text-muted)]">
                                                ,
                                            </span>
                                        )}
                                    </span>
                                ))}
                            </div>
                        )}
                        {post.publishedAt && (
                            <span className="flex items-center gap-1.5">
                                <Calendar
                                    size={14}
                                    className="text-(--accent)"
                                />
                                {formatDate(
                                    post.publishedAt,
                                    tz,
                                    locale,
                                    dateOpts,
                                )}
                            </span>
                        )}
                        <span className="flex items-center gap-1.5">
                            <Clock size={14} className="text-(--accent)" />
                            {readingTime} мин чтения
                        </span>
                        {post.post_status === "draft" && (
                            <span className="text-yellow-400 text-xs font-medium bg-yellow-400/10 px-2 py-0.5 rounded-full">
                                ⏳ Черновик
                            </span>
                        )}
                    </div>
                </header>

                {post.featuredImage?.url && (
                    <div className="mb-8 rounded-lg overflow-hidden border border-(--border)">
                        <Image
                            src={
                                getSafeImageUrl(post.featuredImage.url) ??
                                post.featuredImage.url
                            }
                            alt={post.title || "Превью поста"}
                            width={1200}
                            height={630}
                            className="w-full h-auto object-cover"
                            priority
                            sizes="(max-width: 768px) 100vw, 768px"
                        />
                    </div>
                )}

                <div className="post-content max-w-none">
                    {htmlContent ? (
                        <div
                            dangerouslySetInnerHTML={{ __html: htmlContent }}
                        />
                    ) : (
                        <p className="text-(--text-muted)">Нет содержимого</p>
                    )}
                    <CodeBlockCopyHandler />
                </div>

                <footer className="mt-12 pt-6 border-t border-(--border)">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-4 text-sm text-(--text-secondary)">
                            <span>
                                Опубликовано в{" "}
                                {categories.length > 0 ? (
                                    <span className="inline-flex flex-wrap gap-1">
                                        {categories.map((cat, i) => (
                                            <span key={cat.id}>
                                                <Link
                                                    href={`/blog?category=${cat.slug}`}
                                                    className="text-(--accent) hover:opacity-80 transition-colors inline-flex items-center gap-1"
                                                >
                                                    <Tag size={14} />
                                                    {cat.name}
                                                </Link>
                                                {i < categories.length - 1 && (
                                                    <span className="text-(--text-muted)">
                                                        ,{" "}
                                                    </span>
                                                )}
                                            </span>
                                        ))}
                                    </span>
                                ) : (
                                    "общем разделе"
                                )}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <SaveButton postId={post.id} />
                            <BlogPostActions
                                title={post.title || ""}
                                excerpt={post.excerpt || ""}
                                url={shareUrl}
                            />
                        </div>
                    </div>
                </footer>
            </article>
        </main>
    );
}

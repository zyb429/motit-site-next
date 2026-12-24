
"use client";

import {
    createContext,
    useContext,
    useState,
    type ReactNode,
} from "react";
import {
    Activity,
    BarChart3,
    Building2,
    FileBadge,
    FileQuestion,
    Handshake,
    Headphones,
    Image,
    Mail,
    MousePointerClick,
    Network,
    Quote,
    Search,
    ShieldCheck,
    Sparkles,
    type LucideIcon,
} from "lucide-react";

type BlockMeta = {
    title: string;
    description: string;
    keywords: string[];
    icon: LucideIcon;
};

const BLOCK_META: Record<string, BlockMeta> = {
    Hero: {
        title: "Главный экран",
        description: "Первый экран сайта с заголовком, текстом и изображением.",
        keywords: ["обложка", "баннер", "главная"],
        icon: Image,
    },
    Directions: {
        title: "Направления",
        description: "Карточки основных направлений деятельности компании.",
        keywords: ["услуги", "деятельность", "сервисы"],
        icon: Network,
    },
    CallToAction: {
        title: "Призыв к действию",
        description: "Акцентный блок с предложением связаться или оставить заявку.",
        keywords: ["cta", "заявка", "кнопка"],
        icon: MousePointerClick,
    },
    About: {
        title: "О компании",
        description: "Текстовый рассказ о компании с изображением и ссылкой.",
        keywords: ["информация", "описание", "компания"],
        icon: Building2,
    },
    WhyChooseUs: {
        title: "Наши компетенции",
        description: "Преимущества и экспертные компетенции команды.",
        keywords: ["почему мы", "преимущества", "экспертиза"],
        icon: ShieldCheck,
    },
    Advantages: {
        title: "Преимущества",
        description: "Карточки с ключевыми преимуществами сотрудничества.",
        keywords: ["плюсы", "особенности", "почему выбирают"],
        icon: Sparkles,
    },
    KeyServices: {
        title: "Ключевые услуги",
        description: "Подробный список приоритетных услуг компании.",
        keywords: ["сервисы", "решения", "предложения"],
        icon: Headphones,
    },
    Partners: {
        title: "Партнёры",
        description: "Логотипы партнёров и ссылки на их сайты.",
        keywords: ["логотипы", "клиенты", "сотрудничество"],
        icon: Handshake,
    },
    FAQ: {
        title: "Частые вопросы",
        description: "Вопросы и ответы в удобном формате.",
        keywords: ["faq", "ответы", "справка"],
        icon: FileQuestion,
    },
    Contact: {
        title: "Контакты",
        description: "Контактная информация, адреса и способы связи.",
        keywords: ["телефон", "почта", "адрес", "связь"],
        icon: Mail,
    },
    QualityManagement: {
        title: "Менеджмент качества",
        description: "Политика качества, сертификаты и документы.",
        keywords: ["iso", "сертификаты", "документы", "стандарты"],
        icon: FileBadge,
    },
    Testimonials: {
        title: "Отзывы клиентов",
        description: "Отзывы и мнения клиентов о работе компании.",
        keywords: ["мнения", "рекомендации", "отзывы"],
        icon: Quote,
    },
    Stats: {
        title: "Статистика",
        description: "Числовые показатели и достижения компании.",
        keywords: ["цифры", "показатели", "результаты"],
        icon: BarChart3,
    },
};

type ComponentsSearchContextValue = {
    query: string;
};

const ComponentsSearchContext =
    createContext<ComponentsSearchContextValue>({
        query: "",
    });

function ComponentsOverride({
    children,
}: {
    children: ReactNode;
}) {
    const [query, setQuery] = useState("");

    return (
        <ComponentsSearchContext.Provider value={{ query }}>
            <div className="sticky top-0 z-10 border-b border-(--puck-color-border) bg-(--puck-color-surface) p-3">
                <div className="relative">
                    <Search
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-(--puck-color-text-muted)"
                    />

                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Поиск блоков..."
                        aria-label="Поиск блоков"
                        className="w-full rounded-lg border border-(--puck-color-border) bg-(--puck-field-color-bg) py-2 pl-9 pr-3 text-sm text-(--puck-color-text) outline-none transition-colors placeholder:text-(--puck-color-text-muted) focus:border-(--puck-color-interactive)"
                    />
                </div>

                <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] text-(--puck-color-text-muted)">
                        {query.trim()
                            ? "Результаты поиска"
                            : "Перетащите блок на страницу"}
                    </span>

                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery("")}
                            className="text-[11px] text-(--puck-color-interactive) hover:underline"
                        >
                            Сбросить
                        </button>
                    )}
                </div>
            </div>

            {children}
        </ComponentsSearchContext.Provider>
    );
}

function ComponentItemOverride({
    children,
    name,
}: {
    children: ReactNode;
    name: string;
}) {
    const { query } = useContext(ComponentsSearchContext);

    const meta = BLOCK_META[name];
    const normalizedQuery = query.trim().toLocaleLowerCase("ru");

    const searchableText = [
        name,
        meta?.title ?? "",
        meta?.description ?? "",
        ...(meta?.keywords ?? []),
    ]
        .join(" ")
        .toLocaleLowerCase("ru");

    const matches =
        !normalizedQuery || searchableText.includes(normalizedQuery);

    if (!matches) {
        return <div hidden>{children}</div>;
    }

    const Icon = meta?.icon ?? Activity;

    return (
        <div className="group relative mx-2 my-1 overflow-hidden rounded-xl border border-(--puck-color-border) bg-(--puck-color-surface) transition-all duration-150 hover:border-(--puck-color-interactive) hover:shadow-sm [&_button]:!w-full [&_button]:!rounded-xl">
            <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-(--puck-color-interactive) opacity-0 transition-opacity group-hover:opacity-100" />

            <div className="pointer-events-none absolute left-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg bg-(--puck-color-interactive-soft) text-(--puck-color-interactive)">
                <Icon size={18} strokeWidth={1.8} />
            </div>

            <div className="relative min-w-0">
                <div className="pl-14 pr-2 pt-2">
                    <div className="truncate text-sm font-semibold text-(--puck-color-text)">
                        {meta?.title ?? name}
                    </div>

                    <div className="mt-0.5 line-clamp-2 min-h-8 text-[11px] leading-4 text-(--puck-color-text-muted)">
                        {meta?.description ?? "Добавить блок на страницу."}
                    </div>
                </div>

                <div className="mt-2 border-t border-(--puck-color-border) pt-1">
                    {children}
                </div>
            </div>
        </div>
    );
}

export const puckComponentsOverrides = {
    components: ComponentsOverride,
    drawerItem: ComponentItemOverride,
};

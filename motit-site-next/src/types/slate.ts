import { BaseEditor, type BaseElement, type BaseText } from "slate";
import { ReactEditor } from "slate-react";
import { HistoryEditor } from "slate-history";

// ===== ТИПЫ ДЛЯ ТЕКСТОВЫХ УЗЛОВ =====
export type CustomText = BaseText & {
    text: string;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    strikethrough?: boolean;
    code?: boolean;
};

// ===== ТИПЫ ДЛЯ ЭЛЕМЕНТОВ (БЛОКОВ) =====
export type CustomElementType =
    | "paragraph"
    | "heading-one"
    | "heading-two"
    | "heading-three"
    | "bulleted-list"
    | "numbered-list"
    | "list-item"
    | "block-quote"
    | "code-block"
    | "image"
    | "link";

export type CustomElement = BaseElement & {
    type: CustomElementType;
    url?: string;
    href?: string;
    alt?: string;
    target?: "_blank" | "_self";
};

// ===== РАСШИРЕННЫЙ ТИП РЕДАКТОРА =====
export type CustomEditor = BaseEditor & ReactEditor & HistoryEditor;

// ===== ТИП ПОСТА ИЗ STRAPI =====
export type Post = {
    id: number;
    attributes: {
        title: string;
        slug: string;
        content: CustomElement[];
        excerpt?: string;
        featured_image?: {
            data?: {
                attributes: {
                    url: string;
                    alternativeText?: string;
                };
            };
        };
        categories?: {
            data: Array<{
                id: number;
                attributes: {
                    name: string;
                    slug: string;
                };
            }>;
        };
        author?: {
            data?: {
                attributes: {
                    username: string;
                    email: string;
                    firstname?: string;
                    lastname?: string;
                };
            };
        };
        post_status?: "draft" | "published" | "archived";
        views?: number;
        is_featured?: boolean;
        publishedAt?: string;
        createdAt?: string;
        updatedAt?: string;
    };
};

// ===== ТИП ДЛЯ СОЗДАНИЯ ПОСТА =====
export type CreatePostData = {
    title: string;
    content: CustomElement[];
    excerpt?: string;
    categories?: number[];
    author?: number;
    featured_image?: number;
    post_status?: "draft" | "published" | "archived";
    publishedAt?: string;
    is_featured?: boolean;
};

// ===== ТИПЫ ДЛЯ КОМПОНЕНТА РЕДАКТОРА =====
export interface SlateEditorProps {
    onChange?: (value: CustomElement[]) => void;
    initialValue?: CustomElement[] | null;
    placeholder?: string;
    className?: string;
    readOnly?: boolean;
}

// ===== РАСШИРЯЕМ ГЛОБАЛЬНЫЕ ТИПЫ SLATE =====
declare module "slate" {
    interface CustomTypes {
        Editor: CustomEditor;
        Element: CustomElement;
        Text: CustomText;
    }
}

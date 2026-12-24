
"use client";

import { Puck, type Config, type Data, createUsePuck } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import { useRouter } from "next/navigation";
import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type MouseEvent as ReactMouseEvent,
} from "react";
import {
    Smartphone,
    Tablet,
    Monitor,
    PlusCircle,
    Check,
    X,
    Laptop,
    Upload,
    Sun,
    Moon,
    Undo2,
    Redo2,
    Palette,
    LayoutTemplate,
    PanelBottom,
    Blocks,
    History,
    PanelLeft,
    PanelRight,
    Layers,
} from "lucide-react";
import { createPuckConfig } from "@/lib/puck/config";
import type { SocialOption } from "@/lib/social-options";
import { HeaderEditorPanel } from "@/components/admin/puck-editors/HeaderEditorPanel";
import { FooterEditorPanel } from "@/components/admin/puck-editors/FooterEditorPanel";
import { PuckVersionsModal } from "@/components/admin/PuckVersionsModal";
import { usePuckHistory } from "@/components/admin/puck-editor/hooks/usePuckHistory";
import { puckComponentsOverrides } from "@/components/admin/puck-editor/components-panel/ComponentsPanelOverride";
import { LayersPanel } from "@/components/admin/puck-editor/layers-panel/LayersPanel";

const usePuck = createUsePuck();

function stableStringify(value: unknown): string {
    if (value === null || typeof value !== "object") {
        return JSON.stringify(value);
    }

    if (Array.isArray(value)) {
        return `[${value.map(stableStringify).join(",")}]`;
    }

    const record = value as Record<string, unknown>;

    return `{${Object.keys(record)
        .sort()
        .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
        .join(",")}}`;
}

const BASE_VIEWPORTS = [
    {
        width: 375,
        height: 812,
        label: "Mobile",
        icon: <Smartphone size={16} />,
    },
    {
        width: 768,
        height: 1024,
        label: "Tablet",
        icon: <Tablet size={16} />,
    },
    {
        width: 1280,
        height: 800,
        label: "Desktop",
        icon: <Laptop size={16} />,
    },
    {
        width: 1536,
        height: 960,
        label: "Wide",
        icon: <Monitor size={16} />,
    },
];

const EDITOR_STYLE_KEY = "motit:puck-editor-style";

const EDITOR_STYLES: Record<string, Record<string, string>> = {
    auto: {
        "--puck-color-surface": "var(--bg-card)",
        "--puck-color-surface-muted": "var(--bg-primary)",
        "--puck-color-surface-subtle": "var(--bg-card-hover)",
        "--puck-color-surface-inverse": "var(--text-primary)",
        "--puck-color-border": "var(--border)",
        "--puck-color-border-hover": "var(--border-hover)",
        "--puck-color-border-muted": "var(--border)",
        "--puck-color-border-inverse": "var(--border-hover)",
        "--puck-color-text": "var(--text-primary)",
        "--puck-color-text-secondary": "var(--text-secondary)",
        "--puck-color-text-muted": "var(--text-muted)",
        "--puck-color-text-subtle": "var(--text-muted)",
        "--puck-color-text-inverse": "#ffffff",
        "--puck-color-interactive": "var(--accent)",
        "--puck-color-interactive-hover": "var(--accent-hover)",
        "--puck-color-interactive-active": "var(--accent)",
        "--puck-color-interactive-subtle": "var(--accent-dim)",
        "--puck-color-interactive-soft": "var(--accent-dim)",
        "--puck-color-interactive-soft-hover": "var(--accent-dim)",
        "--puck-color-interactive-neutral-hover": "var(--bg-card-hover)",
        "--puck-color-focus-ring": "var(--border-hover)",
        "--puck-color-highlight": "var(--accent-dim)",
        "--puck-color-selection-bg": "var(--accent-dim)",
        "--puck-color-selection-border": "var(--accent)",
        "--puck-color-line-placeholder": "var(--accent)",
        "--puck-color-bg-disabled": "var(--bg-secondary)",
        "--puck-color-text-disabled": "var(--text-muted)",
        "--puck-color-overlay-backdrop": "rgba(0, 0, 0, 0.65)",
        "--puck-field-color-bg": "var(--bg-secondary)",
        "--puck-field-color-text": "var(--text-primary)",
        "--puck-field-color-border": "var(--border)",
        "--puck-field-color-border-hover": "var(--border-hover)",
    },

    light: {
        "--puck-color-surface": "#ffffff",
        "--puck-color-surface-muted": "#f2f6f4",
        "--puck-color-surface-subtle": "#eaf3ef",
        "--puck-color-surface-inverse": "#14231e",
        "--puck-color-border": "#e2ebe7",
        "--puck-color-border-hover": "#0b8f86",
        "--puck-color-border-muted": "#edf2ef",
        "--puck-color-border-inverse": "#647c72",
        "--puck-color-text": "#081410",
        "--puck-color-text-secondary": "#3c534b",
        "--puck-color-text-muted": "#6a7f77",
        "--puck-color-text-subtle": "#8a9b94",
        "--puck-color-text-inverse": "#ffffff",
        "--puck-color-interactive": "#0b8f86",
        "--puck-color-interactive-hover": "#14b8a6",
        "--puck-color-interactive-active": "#08776f",
        "--puck-color-interactive-subtle": "#d9f3ed",
        "--puck-color-interactive-soft": "#eaf8f4",
        "--puck-color-interactive-soft-hover": "#d9f3ed",
        "--puck-color-interactive-neutral-hover": "#edf2ef",
        "--puck-color-focus-ring": "rgba(11, 143, 134, 0.4)",
        "--puck-color-highlight": "#d9f3ed",
        "--puck-color-selection-bg": "rgba(11, 143, 134, 0.12)",
        "--puck-color-selection-border": "#0b8f86",
        "--puck-color-line-placeholder": "#0b8f86",
        "--puck-color-bg-disabled": "#e5ebe8",
        "--puck-color-text-disabled": "#8a9b94",
        "--puck-color-overlay-backdrop": "rgba(0, 0, 0, 0.45)",
        "--puck-field-color-bg": "#ffffff",
        "--puck-field-color-text": "#081410",
        "--puck-field-color-border": "#e2ebe7",
        "--puck-field-color-border-hover": "#0b8f86",
    },

    dark: {
        "--puck-color-surface": "#0e1815",
        "--puck-color-surface-muted": "#060b09",
        "--puck-color-surface-subtle": "#14231e",
        "--puck-color-surface-inverse": "#f3fbf8",
        "--puck-color-border": "rgba(45, 212, 191, 0.12)",
        "--puck-color-border-hover": "rgba(45, 212, 191, 0.4)",
        "--puck-color-border-muted": "rgba(45, 212, 191, 0.08)",
        "--puck-color-border-inverse": "#6d8a7f",
        "--puck-color-text": "#f3fbf8",
        "--puck-color-text-secondary": "#a6c0b6",
        "--puck-color-text-muted": "#6d8a7f",
        "--puck-color-text-subtle": "#526c61",
        "--puck-color-text-inverse": "#081410",
        "--puck-color-interactive": "#2dd4bf",
        "--puck-color-interactive-hover": "#5eead4",
        "--puck-color-interactive-active": "#14b8a6",
        "--puck-color-interactive-subtle": "rgba(45, 212, 191, 0.14)",
        "--puck-color-interactive-soft": "rgba(45, 212, 191, 0.08)",
        "--puck-color-interactive-soft-hover": "rgba(45, 212, 191, 0.14)",
        "--puck-color-interactive-neutral-hover": "rgba(255, 255, 255, 0.06)",
        "--puck-color-focus-ring": "rgba(45, 212, 191, 0.4)",
        "--puck-color-highlight": "rgba(45, 212, 191, 0.15)",
        "--puck-color-selection-bg": "rgba(45, 212, 191, 0.16)",
        "--puck-color-selection-border": "#2dd4bf",
        "--puck-color-line-placeholder": "#2dd4bf",
        "--puck-color-bg-disabled": "#263b34",
        "--puck-color-text-disabled": "#789087",
        "--puck-color-overlay-backdrop": "rgba(0, 0, 0, 0.75)",
        "--puck-field-color-bg": "#0a1210",
        "--puck-field-color-text": "#f3fbf8",
        "--puck-field-color-border": "rgba(45, 212, 191, 0.12)",
        "--puck-field-color-border-hover": "rgba(45, 212, 191, 0.3)",
    },

    midnight: {
        "--puck-color-surface": "#0a1210",
        "--puck-color-surface-muted": "#040907",
        "--puck-color-surface-subtle": "#0f1d18",
        "--puck-color-surface-inverse": "#f3fbf8",
        "--puck-color-border": "rgba(45, 212, 191, 0.16)",
        "--puck-color-border-hover": "#2dd4bf",
        "--puck-color-border-muted": "rgba(45, 212, 191, 0.08)",
        "--puck-color-border-inverse": "#6d8a7f",
        "--puck-color-text": "#f3fbf8",
        "--puck-color-text-secondary": "#a6c0b6",
        "--puck-color-text-muted": "#6d8a7f",
        "--puck-color-text-subtle": "#526c61",
        "--puck-color-text-inverse": "#081410",
        "--puck-color-interactive": "#2dd4bf",
        "--puck-color-interactive-hover": "#5eead4",
        "--puck-color-interactive-active": "#14b8a6",
        "--puck-color-interactive-subtle": "rgba(45, 212, 191, 0.18)",
        "--puck-color-interactive-soft": "rgba(45, 212, 191, 0.08)",
        "--puck-color-interactive-soft-hover": "rgba(45, 212, 191, 0.16)",
        "--puck-color-interactive-neutral-hover": "rgba(255, 255, 255, 0.04)",
        "--puck-color-focus-ring": "rgba(45, 212, 191, 0.45)",
        "--puck-color-highlight": "rgba(45, 212, 191, 0.15)",
        "--puck-color-selection-bg": "rgba(45, 212, 191, 0.18)",
        "--puck-color-selection-border": "#2dd4bf",
        "--puck-color-line-placeholder": "#2dd4bf",
        "--puck-color-bg-disabled": "#1b2b24",
        "--puck-color-text-disabled": "#6d8a7f",
        "--puck-color-overlay-backdrop": "rgba(0, 0, 0, 0.82)",
        "--puck-field-color-bg": "#060b09",
        "--puck-field-color-text": "#f3fbf8",
        "--puck-field-color-border": "rgba(45, 212, 191, 0.16)",
        "--puck-field-color-border-hover": "#2dd4bf",
    },
};

const EDITOR_STYLE_OPTIONS = [
    { value: "auto", label: "Авто (тема админки)" },
    { value: "light", label: "Светлая" },
    { value: "dark", label: "Тёмная" },
    { value: "midnight", label: "Полночь" },
];

function useSyncPreviewTheme(previewTheme: "light" | "dark") {
    useEffect(() => {
        const applyTheme = () => {
            const iframe = document.querySelector(
                ".puck-theme-wrapper iframe",
            ) as HTMLIFrameElement | null;

            if (!iframe) return;

            try {
                const doc = iframe.contentDocument;
                if (!doc) return;

                const html = doc.documentElement;

                html.classList.toggle("dark", previewTheme === "dark");
                html.setAttribute("data-theme", previewTheme);
                html.style.colorScheme = previewTheme;
            } catch {
                // iframe недоступен
            }
        };

        applyTheme();

        const observer = new MutationObserver(applyTheme);

        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });

        return () => observer.disconnect();
    }, [previewTheme]);
}

function InnerPuckShell({
    onPublish,
    viewport,
    setViewport,
    isCustomPanelOpen,
    setIsCustomPanelOpen,
    tempWidth,
    setTempWidth,
    tempHeight,
    setTempHeight,
    handleApplyCustom,
    isCustomSize,
    previewTheme,
    setPreviewTheme,
    storageKey,
    initialData,
    socialOptions,
    editorStyle,
    setEditorStyle,
}: {
    onPublish: (data: Data) => Promise<boolean>;
    viewport: { width: number; height: number };
    setViewport: (v: { width: number; height: number }) => void;
    isCustomPanelOpen: boolean;
    setIsCustomPanelOpen: (v: boolean) => void;
    tempWidth: string;
    setTempWidth: (v: string) => void;
    tempHeight: string;
    setTempHeight: (v: string) => void;
    handleApplyCustom: () => void;
    isCustomSize: boolean;
    previewTheme: "light" | "dark";
    setPreviewTheme: (v: "light" | "dark") => void;
    storageKey: "puck_header" | "puck_footer" | "puck_home";
    initialData: Data;
    socialOptions: SocialOption[];
    editorStyle: string;
    setEditorStyle: (value: string) => void;
}) {
    const appState = usePuck((s) => s.appState);
    const dispatch = usePuck((s) => s.dispatch);

    const {
        canUndo,
        canRedo,
        undo,
        redo,
    } = usePuckHistory();

    const [isPublishing, setIsPublishing] = useState(false);
    const [scale, setScale] = useState(1);
    const [savedSnapshot, setSavedSnapshot] = useState(() =>
        stableStringify(initialData),
    );
    const [justSaved, setJustSaved] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isLeftPanelVisible, setIsLeftPanelVisible] = useState(true);
    const [isRightPanelVisible, setIsRightPanelVisible] = useState(true);
    const [leftPanelTab, setLeftPanelTab] = useState<"components" | "layers">(
        "components",
    );

    const canvasContainerRef = useRef<HTMLDivElement>(null);

    const [leftWidth, setLeftWidth] = useState<number>(() => {
        if (typeof window === "undefined") return 256;

        try {
            const saved = JSON.parse(
                localStorage.getItem("motit:puck-panel-widths") ?? "{}",
            );

            return typeof saved.left === "number" ? saved.left : 256;
        } catch {
            return 256;
        }
    });

    const [rightWidth, setRightWidth] = useState<number>(() => {
        if (typeof window === "undefined") return 320;

        try {
            const saved = JSON.parse(
                localStorage.getItem("motit:puck-panel-widths") ?? "{}",
            );

            return typeof saved.right === "number" ? saved.right : 320;
        } catch {
            return 320;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(
                "motit:puck-panel-widths",
                JSON.stringify({ left: leftWidth, right: rightWidth }),
            );
        } catch {
            // localStorage может быть недоступен
        }
    }, [leftWidth, rightWidth]);

    const startDrag =
        (side: "left" | "right") =>
        (event: ReactMouseEvent<HTMLDivElement>) => {
            event.preventDefault();

            const startX = event.clientX;
            const startWidth = side === "left" ? leftWidth : rightWidth;
            const setter = side === "left" ? setLeftWidth : setRightWidth;
            const min = side === "left" ? 180 : 260;
            const max = side === "left" ? 420 : 560;

            const onMove = (ev: MouseEvent) => {
                const delta = ev.clientX - startX;
                const next =
                    side === "left" ? startWidth + delta : startWidth - delta;

                setter(Math.min(max, Math.max(min, next)));
            };

            const onUp = () => {
                window.removeEventListener("mousemove", onMove);
                window.removeEventListener("mouseup", onUp);
                document.body.style.cursor = "";
                document.body.style.userSelect = "";
            };

            window.addEventListener("mousemove", onMove);
            window.addEventListener("mouseup", onUp);

            document.body.style.cursor = "col-resize";
            document.body.style.userSelect = "none";
        };

    const isLayoutEditor = storageKey !== "puck_home";
    const layoutBlockType = storageKey === "puck_header" ? "Header" : "Footer";

    const selectorZone = appState.ui.itemSelector?.zone;

    const isRootZone =
        selectorZone === "default-zone" || selectorZone === "root:default-zone";

    const selectedItem =
        appState.ui.itemSelector && isRootZone
            ? (appState.data.content ?? [])[appState.ui.itemSelector.index]
            : null;

    const selectedIndex = appState.ui.itemSelector?.index ?? -1;

    const selectedBlockId = selectedItem?.props?.id;

    useEffect(() => {
        if (!selectedItem || selectedIndex < 0) return;

        let animationFrame = 0;
        let attempts = 0;

        const scrollToSelected = () => {
            const frame = document.querySelector<HTMLIFrameElement>(
                ".puck-theme-wrapper iframe",
            );

            const win = frame?.contentWindow;
            const doc = frame?.contentDocument;

            if (!frame || !win || !doc) {
                if (attempts++ < 20) {
                    animationFrame = requestAnimationFrame(scrollToSelected);
                }
                return;
            }

            const components = Array.from(
                doc.querySelectorAll<HTMLElement>(
                    "[data-puck-component]",
                ),
            );

            const expectedId = selectedBlockId
                ? `${selectedItem.type}-${selectedBlockId}`
                : null;

            const element =
                (expectedId
                    ? components.find(
                          (item) =>
                              item.getAttribute("data-puck-component") ===
                              expectedId,
                      )
                    : null) ?? components[selectedIndex];

            if (!element) {
                if (attempts++ < 20) {
                    animationFrame = requestAnimationFrame(scrollToSelected);
                }
                return;
            }

            const rect = element.getBoundingClientRect();

            const targetTop = Math.max(
                0,
                win.scrollY +
                    rect.top -
                    (frame.clientHeight - rect.height) / 2,
            );

            win.scrollTo({
                top: targetTop,
                behavior: "smooth",
            });
        };

        animationFrame = requestAnimationFrame(scrollToSelected);

        return () => cancelAnimationFrame(animationFrame);
    }, [
        selectedItem,
        selectedBlockId,
        selectedIndex,
    ]);

    useEffect(() => {
        if (storageKey !== "puck_home") return;

        const content = appState.data.content ?? [];
        let iframeDoc: Document | null = null;

        const handlePreviewClick = (event: MouseEvent) => {
            const target = event.target;

            if (!(target instanceof Element)) return;

            const component = target.closest<HTMLElement>(
                "[data-puck-component]",
            );

            if (!component) return;

            const componentId = component.dataset.puckComponent;

            if (!componentId) return;

            const index = content.findIndex((item) => {
                const id = item.props?.id;

                return `${item.type}-${id}` === componentId;
            });

            if (index < 0) return;

            dispatch({
                type: "setUi",
                ui: {
                    itemSelector: {
                        index,
                        zone: "root:default-zone",
                    },
                },
            });
        };

        const attachListener = () => {
            const frame = document.querySelector<HTMLIFrameElement>(
                ".puck-theme-wrapper iframe",
            );

            const doc = frame?.contentDocument;

            if (!doc || iframeDoc === doc) return;

            iframeDoc?.removeEventListener("click", handlePreviewClick);

            iframeDoc = doc;
            iframeDoc.addEventListener("click", handlePreviewClick);
        };

        attachListener();

        const observer = new MutationObserver(attachListener);

        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });

        return () => {
            observer.disconnect();
            iframeDoc?.removeEventListener("click", handlePreviewClick);
        };
    }, [storageKey, appState.data.content, dispatch]);

    const showCustomPanel =
        selectedItem?.type === "Header" || selectedItem?.type === "Footer";

    useEffect(() => {
        if (!isLayoutEditor) return;
        if (appState.ui.itemSelector) return;

        const index = (appState.data.content ?? []).findIndex(
            (item) => item.type === layoutBlockType,
        );

        if (index >= 0) {
            dispatch({
                type: "setUi",
                ui: {
                    itemSelector: {
                        index,
                        zone: "root:default-zone",
                    },
                },
            });
        }
    }, [isLayoutEditor, layoutBlockType, appState, dispatch]);

    const isDirty = useMemo(
        () => stableStringify(appState.data) !== savedSnapshot,
        [appState.data, savedSnapshot],
    );

    useSyncPreviewTheme(previewTheme);

    // Масштабируем холст по фактическому размеру центральной области.
    useEffect(() => {
        const container = canvasContainerRef.current;

        if (!container) return;

        const updateScale = () => {
            const availableWidth = Math.max(0, container.clientWidth - 48);
            const availableHeight = Math.max(0, container.clientHeight - 48);

            if (!availableWidth || !availableHeight) return;

            const nextScale = Math.min(
                1,
                availableWidth / viewport.width,
                availableHeight / viewport.height,
            );

            setScale(nextScale);
        };

        const observer = new ResizeObserver(updateScale);

        observer.observe(container);
        updateScale();

        return () => observer.disconnect();
    }, [viewport.width, viewport.height]);

    const handlePublish = async () => {
        setIsPublishing(true);

        try {
            const ok = await onPublish(appState.data);

            if (ok) {
                setSavedSnapshot(stableStringify(appState.data));
                setJustSaved(true);

                window.setTimeout(() => setJustSaved(false), 2000);
            }
        } finally {
            setIsPublishing(false);
        }
    };

    // Ctrl+S / Cmd+S — публикация.
    useEffect(() => {
        if (!isLayoutEditor) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (
                !(event.ctrlKey || event.metaKey) ||
                event.key.toLowerCase() !== "s"
            ) {
                return;
            }

            event.preventDefault();

            if (!isPublishing) {
                void handlePublish();
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLayoutEditor, isPublishing, appState.data]);

    // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y — Undo / Redo.
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey)) {
                return;
            }

            const target = event.target;

            if (target instanceof HTMLElement) {
                const isEditable =
                    target.isContentEditable ||
                    target.tagName === "INPUT" ||
                    target.tagName === "TEXTAREA" ||
                    target.tagName === "SELECT";

                if (isEditable) {
                    return;
                }
            }

            const key = event.key.toLowerCase();

            if (key === "z" && event.shiftKey) {
                event.preventDefault();

                if (canRedo) {
                    redo();
                }

                return;
            }

            if (key === "z") {
                event.preventDefault();

                if (canUndo) {
                    undo();
                }

                return;
            }

            if (key === "y") {
                event.preventDefault();

                if (canRedo) {
                    redo();
                }
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [canUndo, canRedo, undo, redo]);

    return (
        <div className="flex flex-col h-full w-full overflow-hidden">
            <header className="flex items-center justify-between w-full px-4 py-2 border-b border-(--puck-color-border) bg-(--puck-color-surface) shrink-0">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => setIsLeftPanelVisible((value) => !value)}
                        title={
                            isLeftPanelVisible
                                ? "Скрыть панель блоков"
                                : "Показать панель блоков"
                        }
                        aria-label={
                            isLeftPanelVisible
                                ? "Скрыть панель блоков"
                                : "Показать панель блоков"
                        }
                        className="p-2 rounded-md transition-colors hover:bg-(--puck-color-surface-subtle) text-(--puck-color-text)"
                    >
                        <PanelLeft size={17} />
                    </button>

                    <div className="flex items-center gap-0.5 rounded-lg bg-(--puck-color-surface-subtle) p-1">
                        {BASE_VIEWPORTS.map((v) => (
                            <button
                                key={v.label}
                                type="button"
                                onClick={() =>
                                    setViewport({
                                        width: v.width,
                                        height: v.height,
                                    })
                                }
                                title={`${v.label} (${v.width}×${v.height})`}
                                className={`p-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                                    viewport.width === v.width &&
                                    viewport.height === v.height
                                        ? "bg-(--puck-color-surface) text-(--puck-color-interactive-active) shadow-sm"
                                        : "hover:bg-(--puck-color-surface) text-(--puck-color-text-muted)"
                                }`}
                            >
                                {v.icon}

                                <span className="text-xs hidden xl:inline">
                                    {v.width}×{v.height}
                                </span>
                            </button>
                        ))}

                        <button
                            type="button"
                            onClick={() => setIsCustomPanelOpen(true)}
                            title="Настроить кастомный размер"
                            className={`p-1.5 rounded-md transition-all flex items-center gap-1.5 ${
                                isCustomSize
                                    ? "bg-(--puck-color-surface) text-(--puck-color-interactive-active) shadow-sm"
                                    : "hover:bg-(--puck-color-surface) text-(--puck-color-text-muted)"
                            }`}
                        >
                            <PlusCircle size={16} />

                            <span className="text-xs hidden xl:inline">
                                {isCustomSize
                                    ? `${viewport.width}×${viewport.height}`
                                    : "Свой"}
                            </span>
                        </button>
                    </div>

                    <div className="flex items-center gap-0.5 rounded-lg bg-(--puck-color-surface-subtle) p-1">
                        <button
                            type="button"
                            onClick={() => setPreviewTheme("light")}
                            title="Светлая тема для preview"
                            className={`p-1.5 rounded-md transition-all ${
                                previewTheme === "light"
                                    ? "bg-(--puck-color-surface) text-(--puck-color-interactive-active) shadow-sm"
                                    : "hover:bg-(--puck-color-surface) text-(--puck-color-text-muted)"
                            }`}
                        >
                            <Sun size={15} />
                        </button>

                        <button
                            type="button"
                            onClick={() => setPreviewTheme("dark")}
                            title="Тёмная тема для preview"
                            className={`p-1.5 rounded-md transition-all ${
                                previewTheme === "dark"
                                    ? "bg-(--puck-color-surface) text-(--puck-color-interactive-active) shadow-sm"
                                    : "hover:bg-(--puck-color-surface) text-(--puck-color-text-muted)"
                            }`}
                        >
                            <Moon size={15} />
                        </button>
                    </div>

                    <label
                        className="flex items-center gap-1.5 rounded-lg bg-(--puck-color-surface-subtle) px-2 py-1.5"
                        title="Стиль оформления редактора"
                    >
                        <Palette
                            size={15}
                            className="text-(--puck-color-text-muted)"
                        />

                        <select
                            value={editorStyle}
                            onChange={(event) =>
                                setEditorStyle(event.target.value)
                            }
                            className="bg-transparent text-xs text-(--puck-color-text) outline-none cursor-pointer"
                        >
                            {EDITOR_STYLE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setIsHistoryOpen(true)}
                        title="История версий"
                        className="p-2 rounded-md transition-colors hover:bg-(--puck-color-surface-subtle) text-(--puck-color-text)"
                    >
                        <History size={16} />
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            setIsRightPanelVisible((value) => !value)
                        }
                        title={
                            isRightPanelVisible
                                ? "Скрыть инспектор"
                                : "Показать инспектор"
                        }
                        aria-label={
                            isRightPanelVisible
                                ? "Скрыть инспектор"
                                : "Показать инспектор"
                        }
                        className="p-2 rounded-md transition-colors hover:bg-(--puck-color-surface-subtle) text-(--puck-color-text)"
                    >
                        <PanelRight size={16} />
                    </button>

                    <PuckVersionsModal
                        storageKey={storageKey}
                        open={isHistoryOpen}
                        onClose={() => setIsHistoryOpen(false)}
                        onRollback={() => window.location.reload()}
                    />

                    <div className="flex items-center gap-1 mr-2 pr-3 border-r border-(--puck-color-border)">
                        <button
                            type="button"
                            onClick={undo}
                            disabled={!canUndo}
                            title="Отменить (Ctrl+Z)"
                            aria-label="Отменить последнее изменение"
                            className="p-2 rounded-md transition-colors hover:bg-(--puck-color-surface-subtle) text-(--puck-color-text) disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <Undo2 size={16} />
                        </button>

                        <button
                            type="button"
                            onClick={redo}
                            disabled={!canRedo}
                            title="Повторить (Ctrl+Shift+Z)"
                            aria-label="Повторить отменённое изменение"
                            className="p-2 rounded-md transition-colors hover:bg-(--puck-color-surface-subtle) text-(--puck-color-text) disabled:opacity-30 disabled:hover:bg-transparent"
                        >
                            <Redo2 size={16} />
                        </button>
                    </div>

                    {isLayoutEditor && (
                        <>
                            {isDirty ? (
                                <span className="hidden lg:flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-xs font-medium text-amber-600">
                                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                                    Не сохранено
                                </span>
                            ) : (
                                justSaved && (
                                    <span className="hidden lg:flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-medium text-emerald-600">
                                        <Check size={12} />
                                        Сохранено
                                    </span>
                                )
                            )}
                        </>
                    )}

                    <button
                        type="button"
                        onClick={handlePublish}
                        disabled={isPublishing}
                        title={
                            isLayoutEditor
                                ? "Опубликовать (Ctrl+S)"
                                : undefined
                        }
                        className={`px-4 py-2 rounded-lg text-white disabled:opacity-50 transition-all flex items-center gap-2 text-sm font-medium shadow-sm ${
                            justSaved
                                ? "bg-emerald-500 hover:bg-emerald-500"
                                : "bg-(--puck-color-interactive) hover:bg-(--puck-color-interactive-hover)"
                        }`}
                    >
                        {justSaved ? <Check size={16} /> : <Upload size={16} />}

                        {isPublishing
                            ? "Сохранение..."
                            : justSaved
                              ? "Сохранено"
                              : "Опубликовать"}
                    </button>
                </div>
            </header>

            <div className="flex flex-1 min-h-0 overflow-hidden relative">
                {isLeftPanelVisible && (
                    <div
                        className="shrink-0 overflow-y-auto border-r border-(--puck-color-border) bg-(--puck-color-surface) hidden md:block"
                        style={{ width: leftWidth }}
                        suppressHydrationWarning
                    >
                        {isLayoutEditor ? (
                            <>
                                <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-(--puck-color-border) bg-(--puck-color-surface) px-3 py-2.5">
                                    <Blocks
                                        size={14}
                                        className="text-(--puck-color-text-muted)"
                                    />

                                    <span className="text-xs font-semibold uppercase tracking-wider text-(--puck-color-text-secondary)">
                                        Блоки
                                    </span>
                                </div>

                                <Puck.Components />
                            </>
                        ) : (
                            <>
                                <div className="sticky top-0 z-10 border-b border-(--puck-color-border) bg-(--puck-color-surface)">
                                    <div className="grid grid-cols-2 gap-1 p-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setLeftPanelTab("components")
                                            }
                                            className={`flex items-center justify-center gap-2 rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                                                leftPanelTab === "components"
                                                    ? "bg-(--puck-color-interactive-subtle) text-(--puck-color-interactive)"
                                                    : "text-(--puck-color-text-secondary) hover:bg-(--puck-color-surface-subtle)"
                                            }`}
                                        >
                                            <Blocks size={14} />
                                            Блоки
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                setLeftPanelTab("layers")
                                            }
                                            className={`flex items-center justify-center gap-2 rounded-md px-2 py-2 text-xs font-medium transition-colors ${
                                                leftPanelTab === "layers"
                                                    ? "bg-(--puck-color-interactive-subtle) text-(--puck-color-interactive)"
                                                    : "text-(--puck-color-text-secondary) hover:bg-(--puck-color-surface-subtle)"
                                            }`}
                                        >
                                            <Layers size={14} />
                                            Структура
                                        </button>
                                    </div>
                                </div>

                                {leftPanelTab === "components" ? (
                                    <Puck.Components />
                                ) : (
                                    <LayersPanel
                                        items={appState.data.content ?? []}
                                        selectedIndex={
                                            appState.ui.itemSelector &&
                                            (appState.ui.itemSelector.zone ===
                                                "root:default-zone" ||
                                                appState.ui.itemSelector.zone ===
                                                    "default-zone")
                                                ? appState.ui.itemSelector.index
                                                : null
                                        }
                                        onSelect={(index) => {
                                            dispatch({
                                                type: "setUi",
                                                ui: {
                                                    itemSelector: {
                                                        index,
                                                        zone: "root:default-zone",
                                                    },
                                                },
                                            });
                                        }}
                                        onMove={(sourceIndex, destinationIndex) => {
                                          dispatch({
                                              type: "reorder",
                                              sourceIndex,
                                              destinationIndex,
                                              destinationZone: "root:default-zone",
                                          });

                                          dispatch({
                                              type: "setUi",
                                              ui: {
                                                  itemSelector: {
                                                      index: destinationIndex,
                                                      zone: "root:default-zone",
                                                  },
                                              },
                                          });
                                        }}
                                        onDuplicate={(index) => {
                                            dispatch({
                                                type: "duplicate",
                                                sourceIndex: index,
                                                sourceZone: "root:default-zone",
                                            });
                                        }}
                                        onRemove={(index) => {
                                            dispatch({
                                                type: "remove",
                                                index,
                                                zone: "root:default-zone",
                                            });
                                        }}
                                    />
                                )}
                            </>
                        )}
                    </div>
                )}

                {isLeftPanelVisible && (
                    <div
                        onMouseDown={startDrag("left")}
                        title="Потяните, чтобы изменить ширину панели"
                        className="hidden md:block w-1 shrink-0 cursor-col-resize transition-colors hover:bg-(--puck-color-interactive-active)/50"
                    />
                )}

                <div
                    ref={canvasContainerRef}
                    className="flex-1 min-w-0 min-h-0 overflow-auto bg-(--bg-card-hover) p-6 flex justify-center items-start"
                >
                    <div
                        className="relative shrink-0"
                        style={{
                            width: `${viewport.width * scale}px`,
                            height: `${viewport.height * scale}px`,
                        }}
                    >
                        <div
                            className="absolute top-0 left-0 origin-top-left transition-transform duration-200"
                            style={{
                                width: `${viewport.width}px`,
                                height: `${viewport.height}px`,
                                transform: `scale(${scale})`,
                            }}
                        >
                            <div className="absolute -top-6 left-0 right-0 text-center text-xs text-(--puck-color-text-muted) font-mono pointer-events-none z-10">
                                {viewport.width} × {viewport.height} px
                            </div>

                            <div
                                className="w-full h-full overflow-hidden rounded-xl border-2 shadow-2xl"
                                style={{
                                    borderColor: "var(--accent)",
                                    backgroundColor: "var(--bg-primary)",
                                    boxShadow:
                                        "0 12px 40px rgba(0, 0, 0, 0.16)",
                                }}
                            >
                                <Puck.Preview />
                            </div>
                        </div>
                    </div>
                </div>

                {isRightPanelVisible && (
                    <div
                        onMouseDown={startDrag("right")}
                        title="Потяните, чтобы изменить ширину панели"
                        className="hidden md:block w-1 shrink-0 cursor-col-resize transition-colors hover:bg-(--puck-color-interactive-active)/50"
                    />
                )}

                <div
                    className={`shrink-0 overflow-y-auto border-l border-(--puck-color-border) bg-(--puck-color-surface) flex flex-col ${
                        isRightPanelVisible ? "" : "hidden"
                    }`}
                    style={{ width: rightWidth }}
                    suppressHydrationWarning
                >
                    <div className="sticky top-0 z-10 flex items-center gap-2.5 border-b border-(--puck-color-border) bg-(--puck-color-surface) px-3 py-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-(--puck-color-surface-subtle) text-(--puck-color-interactive-active)">
                            {showCustomPanel &&
                            selectedItem?.type === "Footer" ? (
                                <PanelBottom size={14} />
                            ) : storageKey === "puck_footer" ? (
                                <PanelBottom size={14} />
                            ) : (
                                <LayoutTemplate size={14} />
                            )}
                        </span>

                        <div className="min-w-0">
                            <div className="text-sm font-semibold text-(--puck-color-text)">
                                {showCustomPanel
                                    ? selectedItem?.type === "Header"
                                        ? "Шапка сайта"
                                        : "Подвал сайта"
                                    : storageKey === "puck_header"
                                      ? "Шапка сайта"
                                      : storageKey === "puck_footer"
                                        ? "Подвал сайта"
                                        : "Поля блока"}
                            </div>

                            {(isLayoutEditor || showCustomPanel) && (
                                <div className="text-[11px] text-(--puck-color-text-muted)">
                                    Изменения видны в превью сразу · Ctrl+S —
                                    сохранить
                                </div>
                            )}
                        </div>
                    </div>

                    {isCustomPanelOpen && (
                        <div className="p-4 border-b border-(--puck-color-border) bg-(--puck-color-surface-muted) shrink-0">
                            <div className="flex items-center justify-between mb-3 text-xs font-semibold uppercase tracking-wider text-(--puck-color-text-muted)">
                                <span>Размер (px)</span>

                                <button
                                    type="button"
                                    onClick={() => setIsCustomPanelOpen(false)}
                                    className="p-1 hover:bg-(--puck-color-surface-subtle) rounded"
                                    aria-label="Закрыть настройки размера"
                                >
                                    <X size={14} />
                                </button>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="flex-1">
                                    <label className="block text-[11px] mb-1 text-(--puck-color-text-secondary)">
                                        Ширина
                                    </label>

                                    <input
                                        type="number"
                                        min={320}
                                        max={2560}
                                        value={tempWidth}
                                        onChange={(e) =>
                                            setTempWidth(e.target.value)
                                        }
                                        className="w-full p-1.5 text-sm border border-(--puck-color-border) rounded bg-(--puck-color-surface) text-(--puck-color-text)"
                                    />
                                </div>

                                <span className="mt-5 text-(--puck-color-text-muted)">
                                    ×
                                </span>

                                <div className="flex-1">
                                    <label className="block text-[11px] mb-1 text-(--puck-color-text-secondary)">
                                        Высота
                                    </label>

                                    <input
                                        type="number"
                                        min={320}
                                        max={2560}
                                        value={tempHeight}
                                        onChange={(e) =>
                                            setTempHeight(e.target.value)
                                        }
                                        className="w-full p-1.5 text-sm border border-(--puck-color-border) rounded bg-(--puck-color-surface) text-(--puck-color-text)"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleApplyCustom}
                                className="w-full mt-3 p-2 text-sm font-medium rounded bg-(--puck-color-interactive) text-white hover:bg-(--puck-color-interactive-hover) transition-colors flex items-center justify-center gap-2"
                            >
                                <Check size={16} />
                                Применить
                            </button>
                        </div>
                    )}

                    <div className="flex-1 overflow-y-auto">
                        {showCustomPanel ? (
                            selectedItem?.type === "Header" ? (
                                <HeaderEditorPanel />
                            ) : (
                                <FooterEditorPanel
                                    socialOptions={socialOptions}
                                />
                            )
                        ) : (
                            <Puck.Fields />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export function PuckEditorShell({
    storageKey,
    initial,
    initialSocialOptions = [],
}: {
    storageKey: "puck_header" | "puck_footer" | "puck_home";
    initial: Data;
    initialSocialOptions?: SocialOption[];
}) {
    const router = useRouter();

    const [socialOptions, setSocialOptions] =
        useState<SocialOption[]>(initialSocialOptions);

    const [viewport, setViewport] = useState({
        width: 1280,
        height: 800,
    });

    const [isCustomPanelOpen, setIsCustomPanelOpen] = useState(false);
    const [tempWidth, setTempWidth] = useState<string>("1280");
    const [tempHeight, setTempHeight] = useState<string>("800");
    const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("dark");

    const [editorStyle, setEditorStyle] = useState<string>(() => {
        if (typeof window === "undefined") return "auto";

        try {
            const saved = localStorage.getItem(EDITOR_STYLE_KEY);

            return saved && saved in EDITOR_STYLES ? saved : "auto";
        } catch {
            return "auto";
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(EDITOR_STYLE_KEY, editorStyle);
        } catch {
            // localStorage может быть недоступен
        }
    }, [editorStyle]);

    const config: Config = useMemo(
        () => createPuckConfig(socialOptions, storageKey),
        [socialOptions, storageKey],
    );

    const inflightRef = useRef(false);
    const serializedRef = useRef(JSON.stringify(initialSocialOptions));

    const sync = useCallback(async () => {
        if (inflightRef.current) return;

        inflightRef.current = true;

        try {
            const res = await fetch("/api/settings/social-options", {
                cache: "no-store",
            });

            if (!res.ok) return;

            const next: SocialOption[] = await res.json();
            const serialized = JSON.stringify(next);

            if (serialized === serializedRef.current) return;

            serializedRef.current = serialized;
            setSocialOptions(next);
        } catch {
            // ignore
        } finally {
            inflightRef.current = false;
        }
    }, []);

    useEffect(() => {
        void sync(); /* eslint-disable-line react-hooks/set-state-in-effect -- намеренная синхронизация состояния */

        const onFocus = () => {
            if (document.visibilityState !== "visible") return;
            void sync();
        };

        window.addEventListener("focus", onFocus);

        return () => window.removeEventListener("focus", onFocus);
    }, [sync]);

    const onPublish = useCallback(
        async (data: Data): Promise<boolean> => {
            try {
                const res = await fetch("/api/admin/puck", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        key: storageKey,
                        data,
                    }),
                });

                if (!res.ok) {
                    const body = await res.json().catch(() => ({}));

                    alert(`Ошибка: ${body.error ?? res.status}`);

                    return false;
                }

                router.refresh();

                return true;
            } catch (e) {
                console.error(e);
                alert("Сеть недоступна");

                return false;
            }
        },
        [router, storageKey],
    );

    const handleApplyCustom = () => {
        const w = Number(tempWidth);
        const h = Number(tempHeight);

        if (w >= 320 && w <= 2560 && h >= 320 && h <= 2560) {
            setViewport({
                width: w,
                height: h,
            });

            setIsCustomPanelOpen(false);
        } else {
            alert("Ширина и высота должны быть от 320 до 2560 px");
        }
    };

    const isCustomSize = !BASE_VIEWPORTS.some(
        (v) => v.width === viewport.width && v.height === viewport.height,
    );

    return (
        <div
            className="puck-theme-wrapper h-full min-h-0 w-full flex flex-col text-(--puck-color-text)"
            style={EDITOR_STYLES[editorStyle] as CSSProperties}
            suppressHydrationWarning
        >
            <Puck
                config={config}
                data={initial}
                onPublish={onPublish}
                overrides={puckComponentsOverrides}
                iframe={{
                    enabled: true,
                    syncHostStyles: true,
                }}
            >
                <InnerPuckShell
                    onPublish={onPublish}
                    viewport={viewport}
                    setViewport={setViewport}
                    isCustomPanelOpen={isCustomPanelOpen}
                    setIsCustomPanelOpen={setIsCustomPanelOpen}
                    tempWidth={tempWidth}
                    setTempWidth={setTempWidth}
                    tempHeight={tempHeight}
                    setTempHeight={setTempHeight}
                    handleApplyCustom={handleApplyCustom}
                    isCustomSize={isCustomSize}
                    previewTheme={previewTheme}
                    setPreviewTheme={setPreviewTheme}
                    storageKey={storageKey}
                    initialData={initial}
                    socialOptions={socialOptions}
                    editorStyle={editorStyle}
                    setEditorStyle={setEditorStyle}
                />
            </Puck>
        </div>
    );
}


import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";

const MAX_SVG_SIZE = 2 * 1024 * 1024;

const window = new JSDOM("").window;
const DOMPurify = createDOMPurify(window);

const ALLOWED_TAGS = [
    "svg",
    "g",
    "path",
    "circle",
    "ellipse",
    "rect",
    "line",
    "polyline",
    "polygon",
    "defs",
    "linearGradient",
    "radialGradient",
    "stop",
    "clipPath",
    "mask",
    "symbol",
    "use",
    "title",
    "desc",
    "text",
    "tspan",
];

const ALLOWED_ATTR = [
    "xmlns",
    "xmlns:xlink",
    "viewBox",
    "width",
    "height",
    "x",
    "y",
    "x1",
    "x2",
    "y1",
    "y2",
    "cx",
    "cy",
    "r",
    "rx",
    "ry",
    "d",
    "points",
    "fill",
    "fill-rule",
    "fill-opacity",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-opacity",
    "opacity",
    "transform",
    "offset",
    "stop-color",
    "stop-opacity",
    "gradientUnits",
    "gradientTransform",
    "spreadMethod",
    "clip-path",
    "clip-rule",
    "mask",
    "id",
    "class",
    "role",
    "aria-label",
    "preserveAspectRatio",
    "font-size",
    "font-family",
    "font-weight",
    "text-anchor",
    "dominant-baseline",
    "letter-spacing",
    "href",
    "xlink:href",
];

export function sanitizeSvg(input: Buffer): Buffer {
    if (input.length === 0 || input.length > MAX_SVG_SIZE) {
        throw new Error("SVG_INVALID_SIZE");
    }

    const source = input.toString("utf8");

    if (source.includes("\u0000")) {
        throw new Error("SVG_INVALID_ENCODING");
    }

    // Запрещаем DTD и XML-сущности, в том числе внешние.
    if (/<!DOCTYPE|<!ENTITY/i.test(source)) {
        throw new Error("SVG_FORBIDDEN_XML");
    }

    const clean = DOMPurify.sanitize(source, {
        USE_PROFILES: { svg: true, svgFilters: false },
        ALLOWED_TAGS,
        ALLOWED_ATTR,
        FORBID_TAGS: [
            "script",
            "foreignObject",
            "iframe",
            "object",
            "embed",
            "audio",
            "video",
            "style",
        ],
        FORBID_ATTR: ["style"],
        KEEP_CONTENT: false,
    });

    const document = new window.DOMParser().parseFromString(
        clean,
        "image/svg+xml",
    );

    const root = document.documentElement;

    if (
        root.localName !== "svg" ||
        root.namespaceURI !== "http://www.w3.org/2000/svg" ||
        document.getElementsByTagName("parsererror").length > 0
    ) {
        throw new Error("SVG_INVALID_DOCUMENT");
    }

    // Дополнительная проверка ссылок: разрешаем только локальные #id.
    const elements = Array.from(
        document.getElementsByTagName("*"),
    ) as Element[];

    for (const element of elements) {
        const attributes = Array.from(
            element.attributes,
        ) as Attr[];

        for (const attr of attributes) {
            const name = attr.name.toLowerCase();
            const value = attr.value.trim();


            if (name === "href" || name === "xlink:href") {
                if (value && !value.startsWith("#")) {
                    element.removeAttribute(attr.name);
                }
            }

            if (/^on/i.test(name)) {
                element.removeAttribute(attr.name);
            }
        }
    }

    return Buffer.from(
        new window.XMLSerializer().serializeToString(root),
        "utf8",
    );
}

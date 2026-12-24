
type RGB = {
    r: number;
    g: number;
    b: number;
};

type OKLab = {
    L: number;
    a: number;
    b: number;
};

type OKLCH = {
    L: number;
    C: number;
    h: number;
};

type ParsedColor = RGB & {
    alpha: number;
};

type SitePalette = Record<string, string>;

const DEFAULT_ACCENT = "#0b8f86";
const NEUTRAL = "#ffffff";

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function srgbToLinear(value: number): number {
    return value <= 0.04045
        ? value / 12.92
        : Math.pow((value + 0.055) / 1.055, 2.4);
}

function linearToSrgb(value: number): number {
    return value <= 0.0031308
        ? value * 12.92
        : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
}

function parseHex(hex: string): ParsedColor | null {
    const value = hex.replace(/^#/, "");

    if (![3, 4, 6, 8].includes(value.length)) {
        return null;
    }

    const expanded =
        value.length <= 4
            ? value
                  .split("")
                  .map((character) => character + character)
                  .join("")
            : value;

    if (!/^[0-9a-f]+$/i.test(expanded)) {
        return null;
    }

    const hasAlpha = expanded.length === 8;

    return {
        r: parseInt(expanded.slice(0, 2), 16),
        g: parseInt(expanded.slice(2, 4), 16),
        b: parseInt(expanded.slice(4, 6), 16),
        alpha: hasAlpha
            ? parseInt(expanded.slice(6, 8), 16) / 255
            : 1,
    };
}

function parseRgb(input: string): ParsedColor | null {
    const match = input.match(
        /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(\d*\.?\d+)\s*)?\)$/i,
    );

    if (!match) return null;

    const r = Number(match[1]);
    const g = Number(match[2]);
    const b = Number(match[3]);

    const isRgba = input.toLowerCase().startsWith("rgba(");
    const alpha = match[4] === undefined ? 1 : Number(match[4]);

    if (
        [r, g, b].some(
            (channel) =>
                !Number.isInteger(channel) ||
                channel < 0 ||
                channel > 255,
        ) ||
        !Number.isFinite(alpha) ||
        alpha < 0 ||
        alpha > 1 ||
        (isRgba && match[4] === undefined) ||
        (!isRgba && match[4] !== undefined)
    ) {
        return null;
    }

    return { r, g, b, alpha };
}

function parseColor(input: string): ParsedColor {
    const value = input.trim();

    const parsed = value.startsWith("#")
        ? parseHex(value)
        : parseRgb(value);

    if (!parsed) {
        return {
            ...parseHex(DEFAULT_ACCENT)!,
            alpha: 1,
        };
    }

    return parsed;
}

function compositeColor(
    foreground: ParsedColor,
    background: RGB,
): RGB {
    const alpha = foreground.alpha;

    return {
        r: foreground.r * alpha + background.r * (1 - alpha),
        g: foreground.g * alpha + background.g * (1 - alpha),
        b: foreground.b * alpha + background.b * (1 - alpha),
    };
}

function rgbToOklab(rgb: RGB): OKLab {
    const r = srgbToLinear(rgb.r / 255);
    const g = srgbToLinear(rgb.g / 255);
    const b = srgbToLinear(rgb.b / 255);

    const l = Math.cbrt(
        0.4122214708 * r +
            0.5363325363 * g +
            0.0514459929 * b,
    );

    const m = Math.cbrt(
        0.2119034982 * r +
            0.6806995451 * g +
            0.1073969566 * b,
    );

    const s = Math.cbrt(
        0.0883024619 * r +
            0.2817188376 * g +
            0.6299787005 * b,
    );

    return {
        L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    };
}

function oklabToOklch(lab: OKLab): OKLCH {
    return {
        L: lab.L,
        C: Math.sqrt(lab.a * lab.a + lab.b * lab.b),
        h: (Math.atan2(lab.b, lab.a) * 180) / Math.PI,
    };
}

function oklchToRgb(color: OKLCH): RGB {
    const radians = (color.h * Math.PI) / 180;

    const a = color.C * Math.cos(radians);
    const b = color.C * Math.sin(radians);

    const l_ = color.L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = color.L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = color.L - 0.0894841775 * a - 1.291485548 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

    return {
        r: clamp(linearToSrgb(r), 0, 1) * 255,
        g: clamp(linearToSrgb(g), 0, 1) * 255,
        b: clamp(linearToSrgb(blue), 0, 1) * 255,
    };
}

function toHex(rgb: RGB): string {
    const channel = (value: number) =>
        Math.round(clamp(value, 0, 255))
            .toString(16)
            .padStart(2, "0");

    return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`;
}

function toRgba(rgb: RGB, alpha: number): string {
    return `rgb(${Math.round(clamp(rgb.r, 0, 255))} ${Math.round(
        clamp(rgb.g, 0, 255),
    )} ${Math.round(clamp(rgb.b, 0, 255))} / ${clamp(alpha, 0, 1)})`;
}

function toOklchHex(color: OKLCH): string {
    const safeColor = {
        L: clamp(color.L, 0, 1),
        C: clamp(color.C, 0, 0.4),
        h: color.h,
    };

    let rgb = oklchToRgb(safeColor);

    // Gamut mapping: уменьшаем chroma, сохраняя светлоту и hue.
    if (
        rgb.r < 0 ||
        rgb.r > 255 ||
        rgb.g < 0 ||
        rgb.g > 255 ||
        rgb.b < 0 ||
        rgb.b > 255
    ) {
        let low = 0;
        let high = safeColor.C;

        for (let i = 0; i < 18; i++) {
            const middle = (low + high) / 2;

            const candidate = oklchToRgb({
                ...safeColor,
                C: middle,
            });

            const inGamut =
                candidate.r >= 0 &&
                candidate.r <= 255 &&
                candidate.g >= 0 &&
                candidate.g <= 255 &&
                candidate.b >= 0 &&
                candidate.b <= 255;

            if (inGamut) {
                low = middle;
            } else {
                high = middle;
            }
        }

        rgb = oklchToRgb({
            ...safeColor,
            C: low,
        });
    }

    return toHex(rgb);
}

function relativeLuminance(hex: string): number {
    const rgb = parseHex(hex)!;

    const r = srgbToLinear(rgb.r / 255);
    const g = srgbToLinear(rgb.g / 255);
    const b = srgbToLinear(rgb.b / 255);

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
    const first = relativeLuminance(a);
    const second = relativeLuminance(b);

    const lighter = Math.max(first, second);
    const darker = Math.min(first, second);

    return (lighter + 0.05) / (darker + 0.05);
}

function contrastText(background: string): string {
    const black = "#000000";
    const white = "#ffffff";

    return contrastRatio(background, black) >=
        contrastRatio(background, white)
        ? black
        : white;
}

function makeAccent(
    base: OKLCH,
    lightness: number,
    chromaMultiplier = 1,
): string {
    return toOklchHex({
        L: lightness,
        C: Math.min(base.C * chromaMultiplier, 0.22),
        h: base.h,
    });
}

function createLightPalette(base: OKLCH): SitePalette {
    const chroma = base.C < 0.015 ? 0 : base.C;

    const accentBase = {
        ...base,
        C: chroma,
        L: clamp(base.L, 0.38, 0.68),
    };

    const accent = makeAccent(
        accentBase,
        clamp(accentBase.L, 0.4, 0.62),
        1,
    );

    const accentHover = makeAccent(
        accentBase,
        clamp(accentBase.L - 0.07, 0.32, 0.58),
        1.04,
    );

    const accentDim = makeAccent(
        accentBase,
        0.94,
        0.12,
    );

    const accentRgb = oklchToRgb(accentBase);
    const brandGlow = toRgba(accentRgb, 0.18);
    const brandGlowSoft = toRgba(accentRgb, 0.10);

    return {
        "--light-accent": accent,
        "--light-accent-hover": accentHover,
        "--light-accent-dim": accentDim,
        "--light-accent-contrast": contrastText(accent),

        "--light-bg-primary": "#f8fafc",
        "--light-bg-secondary": "#f1f5f9",
        "--light-bg-card": "#ffffff",
        "--light-bg-card-hover": "#f8fafc",

        "--light-text-primary": "#17212b",
        "--light-text-secondary": "#526170",
        "--light-text-muted": "#82909e",

        "--light-border": "#e2e8f0",
        "--light-border-hover": "#cbd5e1",

        "--light-card-shadow":
            "0 2px 8px -2px rgb(15 23 42 / 0.07), 0 1px 3px rgb(15 23 42 / 0.04)",

        "--light-card-shadow-hover":
            "0 13px 27px -5px rgb(15 23 42 / 0.12), 0 5px 12px -5px rgb(15 23 42 / 0.07)",

        "--light-selection-bg": accentDim,
        "--light-selection-color": accent,

        "--light-text-gradient": `linear-gradient(120deg, ${accent}, ${accentHover})`,

        "--light-brand-glow": brandGlow,
        "--light-brand-glow-soft": brandGlowSoft,

        "--light-accent-on-dark": makeAccent(
            accentBase,
            0.82,
            0.8,
        ),
    };
}

function createDarkPalette(base: OKLCH): SitePalette {
    const chroma = base.C < 0.015 ? 0 : base.C;

    const accentBase = {
        ...base,
        C: chroma,
    };

    const accent = makeAccent(
        accentBase,
        clamp(Math.max(base.L, 0.72), 0.7, 0.84),
        0.9,
    );

    const accentHover = makeAccent(
        accentBase,
        clamp(Math.max(base.L + 0.12, 0.82), 0.78, 0.91),
        0.85,
    );

    const accentDim = makeAccent(
        accentBase,
        0.34,
        0.28,
    );

    const accentRgb = oklchToRgb(accentBase);
    const brandGlow = toRgba(accentRgb, 0.22);
    const brandGlowSoft = toRgba(accentRgb, 0.14);

    return {
        "--dark-accent": accent,
        "--dark-accent-hover": accentHover,
        "--dark-accent-dim": accentDim,
        "--dark-accent-contrast": contrastText(accent),

        "--dark-bg-primary": "#0b1219",
        "--dark-bg-secondary": "#111c26",
        "--dark-bg-card": "#14212c",
        "--dark-bg-card-hover": "#192936",

        "--dark-text-primary": "#edf3f7",
        "--dark-text-secondary": "#b2c0cb",
        "--dark-text-muted": "#8293a1",

        "--dark-border": "#263642",
        "--dark-border-hover": "#3a505e",

        "--dark-card-shadow":
            "0 2px 10px -2px rgb(0 0 0 / 0.25), 0 1px 4px rgb(0 0 0 / 0.15)",

        "--dark-card-shadow-hover":
            "0 13px 27px -5px rgb(0 0 0 / 0.4), 0 5px 12px -5px rgb(0 0 0 / 0.22)",

        "--dark-selection-bg": accentDim,
        "--dark-selection-color": accent,

        "--dark-text-gradient": `linear-gradient(120deg, ${accent}, ${accentHover})`,

        "--dark-brand-glow": brandGlow,
        "--dark-brand-glow-soft": brandGlowSoft,

        "--dark-accent-on-dark": accent,
    };
}

export function createSitePalette(
    inputColor: string | null | undefined,
): SitePalette {
    const parsed = parseColor(inputColor || DEFAULT_ACCENT);

    const opaque = compositeColor(parsed, {
        r: 255,
        g: 255,
        b: 255,
    });

    const lab = rgbToOklab(opaque);
    const base = oklabToOklch(lab);

    // Почти серые цвета не должны получать случайный оттенок.
    if (base.C < 0.008) {
        base.C = 0;
        base.h = 0;
    }

    // Защита от крайних значений, при которых акцент
    // теряет читаемость и перестаёт выполнять свою функцию.
    base.L = clamp(base.L, 0.22, 0.88);
    base.C = clamp(base.C, 0, 0.24);

    return {
        "--brand-color": toOklchHex(base),

        ...createLightPalette(base),
        ...createDarkPalette(base),
    };
}

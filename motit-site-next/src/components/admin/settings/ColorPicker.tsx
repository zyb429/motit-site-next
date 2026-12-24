"use client";

import { useEffect, useRef, useState } from "react";
import { HexColorPicker } from "react-colorful";

const DEFAULT_COLOR = "#0b8f86";

const PRESETS = [
    "#0b8f86",
    "#14b8a6",
    "#2dd4bf",
    "#7dfff0",
    "#22c55e",
    "#34d399",
    "#f59e0b",
    "#ef4444",
    "#060b09",
    "#111827",
];

type Rgba = {
    r: number;
    g: number;
    b: number;
    a: number;
};

function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
}

function parseColor(value: string): Rgba | null {
    const input = value.trim();

    const hexMatch = input.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i);

    if (hexMatch) {
        let hex = hexMatch[1];

        if (hex.length === 3 || hex.length === 4) {
            hex = [...hex].map((char) => char + char).join("");
        }

        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a =
            hex.length === 8
                ? parseInt(hex.slice(6, 8), 16) / 255
                : 1;

        return { r, g, b, a };
    }

    const rgbMatch = input.match(
        /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(\d*\.?\d+)\s*)?\)$/i,
    );

    if (rgbMatch) {
        const [, red, green, blue, alpha] = rgbMatch;

        const r = Number(red);
        const g = Number(green);
        const b = Number(blue);
        const a = alpha === undefined ? 1 : Number(alpha);

        if (
            r > 255 ||
            g > 255 ||
            b > 255 ||
            a < 0 ||
            a > 1 ||
            (input.toLowerCase().startsWith("rgba(") && alpha === undefined) ||
            (input.toLowerCase().startsWith("rgb(") && alpha !== undefined)
        ) {
            return null;
        }

        return { r, g, b, a };
    }

    return null;
}

function rgbaToHex({ r, g, b, a }: Rgba): string {
    const toHex = (value: number) =>
        Math.round(value).toString(16).padStart(2, "0");

    const alpha = Math.round(a * 255);

    return `#${toHex(r)}${toHex(g)}${toHex(b)}${
        alpha === 255 ? "" : toHex(alpha)
    }`;
}

function rgbaToString({ r, g, b, a }: Rgba): string {
    return a < 1
        ? `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Number(a.toFixed(2))})`
        : `#${rgbaToHex({ r, g, b, a: 1 }).slice(1)}`;
}

export function ColorPicker({
    name,
    defaultValue,
}: {
    name: string;
    defaultValue?: string;
}) {
    const initialValue = defaultValue?.trim() || DEFAULT_COLOR;
    const parsedInitial = parseColor(initialValue);
    const initialRgba = parsedInitial ?? parseColor(DEFAULT_COLOR)!;

    const [mode, setMode] = useState<"hex" | "rgba">("hex");
    const [color, setColor] = useState(rgbaToHex(initialRgba));
    const [rgba, setRgba] = useState<Rgba>(initialRgba);
    const [open, setOpen] = useState(false);

    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const handler = (event: MouseEvent) => {
            if (
                ref.current &&
                !ref.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        };

        document.addEventListener("mousedown", handler);

        return () => {
            document.removeEventListener("mousedown", handler);
        };
    }, [open]);

    const updateColor = (next: Rgba) => {
        setRgba(next);
        setColor(rgbaToHex(next));
    };

    const handleHexChange = (value: string) => {
        setColor(value);

        const parsed = parseColor(value);

        if (parsed) {
            setRgba(parsed);
        }
    };

    const handleRgbaChange = (
        field: keyof Rgba,
        value: string,
    ) => {
        if (value.trim() === "") return;

        const number = Number(value);

        if (!Number.isFinite(number)) return;

        const next = {
            ...rgba,
            [field]:
                field === "a"
                    ? clamp(number, 0, 1)
                    : clamp(Math.round(number), 0, 255),
        };

        updateColor(next);
    };

    const validColor = parseColor(color) !== null;

    const pickerColor = rgbaToHex({
        ...rgba,
        a: 1,
    });

    const previewColor = rgbaToString(rgba);

    const finalValue = validColor
        ? rgbaToString(rgba)
        : rgbaToString(initialRgba);

    const reset = () => {
        const parsed = parseColor(initialValue) ?? parseColor(DEFAULT_COLOR)!;
        updateColor(parsed);
    };

    return (
        <div className="space-y-3" ref={ref}>
            <div className="flex gap-2 text-xs">
                <button
                    type="button"
                    onClick={() => setMode("hex")}
                    className={`px-2 py-1 rounded ${
                        mode === "hex"
                            ? "bg-(--accent) text-white"
                            : "bg-(--bg-secondary) text-(--text-muted)"
                    }`}
                >
                    HEX
                </button>

                <button
                    type="button"
                    onClick={() => setMode("rgba")}
                    className={`px-2 py-1 rounded ${
                        mode === "rgba"
                            ? "bg-(--accent) text-white"
                            : "bg-(--bg-secondary) text-(--text-muted)"
                    }`}
                >
                    RGBA
                </button>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
                <button
                    type="button"
                    onClick={() => setOpen((value) => !value)}
                    className="w-10 h-10 rounded-lg border border-(--border) shadow-sm cursor-pointer"
                    style={{
                        backgroundColor: previewColor,
                    }}
                    aria-label="Выбрать цвет"
                    title="Открыть палитру"
                />

                {mode === "hex" ? (
                    <>
                        <input
                            type="text"
                            value={color}
                            onChange={(event) =>
                                handleHexChange(event.target.value)
                            }
                            className="w-36 px-3 py-2 rounded-lg text-sm bg-(--bg-primary) text-(--text-primary) border border-(--border) focus:border-(--accent) outline-none font-mono"
                            placeholder="#0b8f86"
                            aria-label="HEX цвет"
                        />

                        {!validColor && (
                            <span className="text-xs text-red-400">
                                Некорректный цвет
                            </span>
                        )}
                    </>
                ) : (
                    <div className="flex items-center gap-2 flex-wrap">
                        {(["r", "g", "b"] as const).map((field) => (
                            <label
                                key={field}
                                className="flex items-center gap-1"
                            >
                                <span className="text-xs text-(--text-muted) uppercase">
                                    {field}
                                </span>

                                <input
                                    type="number"
                                    min={0}
                                    max={255}
                                    value={rgba[field]}
                                    onChange={(event) =>
                                        handleRgbaChange(
                                            field,
                                            event.target.value,
                                        )
                                    }
                                    className="w-14 px-2 py-1 rounded border border-(--border) bg-(--bg-primary) text-(--text-primary) text-xs"
                                />
                            </label>
                        ))}

                        <label className="flex items-center gap-1">
                            <span className="text-xs text-(--text-muted)">
                                A
                            </span>

                            <input
                                type="number"
                                min={0}
                                max={1}
                                step={0.01}
                                value={rgba.a}
                                onChange={(event) =>
                                    handleRgbaChange(
                                        "a",
                                        event.target.value,
                                    )
                                }
                                className="w-14 px-2 py-1 rounded border border-(--border) bg-(--bg-primary) text-(--text-primary) text-xs"
                            />
                        </label>
                    </div>
                )}

                {color.toLowerCase() !== initialValue.toLowerCase() && (
                    <button
                        type="button"
                        onClick={reset}
                        className="text-xs text-(--text-muted) hover:text-(--text-primary)"
                    >
                        Сбросить
                    </button>
                )}
            </div>

            {mode === "rgba" && (
                <div className="space-y-2">
                    {(["r", "g", "b", "a"] as const).map((field) => (
                        <label
                            key={field}
                            className="flex items-center gap-3"
                        >
                            <span className="w-4 text-xs uppercase text-(--text-muted)">
                                {field}
                            </span>

                            <input
                                type="range"
                                min={0}
                                max={field === "a" ? 1 : 255}
                                step={field === "a" ? 0.01 : 1}
                                value={rgba[field]}
                                onChange={(event) =>
                                    handleRgbaChange(
                                        field,
                                        event.target.value,
                                    )
                                }
                                className="flex-1 cursor-pointer"
                            />

                            <span className="w-10 text-right text-xs text-(--text-muted) tabular-nums">
                                {field === "a"
                                    ? rgba.a.toFixed(2)
                                    : rgba[field]}
                            </span>
                        </label>
                    ))}
                </div>
            )}

            <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                    <button
                        key={preset}
                        type="button"
                        onClick={() => handleHexChange(preset)}
                        className={`w-7 h-7 rounded border cursor-pointer transition-transform hover:scale-110 ${
                            color.toLowerCase() === preset.toLowerCase()
                                ? "ring-2 ring-(--accent)"
                                : ""
                        }`}
                        style={{
                            backgroundColor: preset,
                            borderColor: "var(--border)",
                        }}
                        title={preset}
                        aria-label={`Выбрать цвет ${preset}`}
                    />
                ))}
            </div>

            {open && (
                <div className="p-3 rounded-lg border border-(--border) bg-(--bg-card) shadow-lg">
                    <HexColorPicker
                        color={pickerColor}
                        onChange={(value) => {
                            const parsed = parseColor(value);
                            if (parsed) updateColor({
                                ...parsed,
                                a: rgba.a,
                            });
                        }}
                    />

                    <div className="flex justify-end mt-3">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="px-3 py-1 text-sm rounded bg-(--accent) text-white"
                        >
                            Готово
                        </button>
                    </div>
                </div>
            )}

            <input
                type="hidden"
                name={name}
                value={finalValue}
            />
        </div>
    );
}

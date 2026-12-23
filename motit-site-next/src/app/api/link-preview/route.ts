// src/app/api/link-preview/route.ts
export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import net from "node:net";

export const runtime = "nodejs";

function isPrivateIPv4(ip: string): boolean {
    const parts = ip.split(".").map((p) => Number(p));
    if (
        parts.length !== 4 ||
        parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)
    ) {
        return true;
    }

    const [a, b] = parts;
    return (
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        a === 0
    );
}

function isPrivateIPv6(ip: string): boolean {
    const normalized = ip.toLowerCase();
    return (
        normalized === "::1" ||
        normalized === "::" ||
        normalized.startsWith("fc") ||
        normalized.startsWith("fd") ||
        normalized.startsWith("fe80:")
    );
}

function isDisallowedTarget(target: URL): boolean {
    const hostname = target.hostname.toLowerCase();
    if (!hostname) return true;

    if (
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        !hostname.includes(".")
    ) {
        return true;
    }

    const ipType = net.isIP(hostname);
    if (ipType === 4) return isPrivateIPv4(hostname);
    if (ipType === 6) return isPrivateIPv6(hostname);

    return false;
}

export async function GET(req: NextRequest) {
    const url = req.nextUrl.searchParams.get("url");
    if (!url) {
        return NextResponse.json({ error: "url required" }, { status: 400 });
    }

    try {
        const target = new URL(url);
        if (!["http:", "https:"].includes(target.protocol)) {
            return NextResponse.json(
                { error: "invalid protocol" },
                { status: 400 },
            );
        }
        if (isDisallowedTarget(target)) {
            return NextResponse.json(
                { error: "disallowed target" },
                { status: 400 },
            );
        }

        const res = await fetch(target.toString(), {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; MotitBot/1.0)" },
            signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) {
            return NextResponse.json(
                { error: "fetch failed" },
                { status: 502 },
            );
        }

        const html = await res.text();
        const head = html.slice(0, 200_000);

        const pick = (re: RegExp) => {
            const m = head.match(re);
            return m ? m[1].trim() : undefined;
        };

        const title =
            pick(
                /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"]+)["']/i,
            ) ?? pick(/<title[^>]*>([^<]+)<\/title>/i);
        const description =
            pick(
                /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"]+)["']/i,
            ) ??
            pick(
                /<meta[^>]+name=["']description["'][^>]+content=["']([^"]+)["']/i,
            );
        const image = pick(
            /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"]+)["']/i,
        );
        const siteName = pick(
            /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"]+)["']/i,
        );
        const favicon =
            pick(
                /<link[^>]+rel=["'](?:icon|shortcut icon)["'][^>]+href=["']([^"]+)["']/i,
            ) ?? `https://${target.hostname}/favicon.ico`;

        return NextResponse.json({
            data: { title, description, image, siteName, favicon },
        });
    } catch {
        return NextResponse.json({ error: "fetch failed" }, { status: 502 });
    }
}

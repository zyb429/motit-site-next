
import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPSTREAM =
    process.env.S3_PROXY_TARGET ??
    "http://localhost:9000/motit-uploads";

const MAX_PUBLIC_FILE_SIZE = 100 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 10_000;

const SAFE_INLINE_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "image/avif",
    "image/x-icon",
]);

const SAFE_SVG_TYPE = "image/svg+xml";

function errorResponse(
    message: string,
    status: number,
    cacheControl = "no-store",
): Response {
    return new Response(message, {
        status,
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": cacheControl,
        },
    });
}

function getUpstreamMime(value: string | null): string | null {
    if (!value) {
        return null;
    }

    const mime = value
        .split(";")[0]
        .trim()
        .toLowerCase();

    if (
        !/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(mime)
    ) {
        return null;
    }

    return mime;
}

function isValidPath(path: unknown): path is string[] {
    if (
        !Array.isArray(path) ||
        path.length === 0 ||
        path.length > 20
    ) {
        return false;
    }

    return path.every(
        (segment) =>
            typeof segment === "string" &&
            segment.length > 0 &&
            segment.length <= 255 &&
            segment !== "." &&
            segment !== ".." &&
            /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(segment),
    );
}

function getTargetUrl(path: string[]): URL {
    let base: URL;

    try {
        base = new URL(UPSTREAM);
    } catch {
        throw new Error("Invalid S3 proxy configuration");
    }

    if (
        !["http:", "https:"].includes(base.protocol) ||
        base.username ||
        base.password ||
        base.search ||
        base.hash
    ) {
        throw new Error("Invalid S3 proxy configuration");
    }

    const basePath = base.pathname.replace(/\/+$/, "");

    const encodedPath = path
        .map((segment) => encodeURIComponent(segment))
        .join("/");

    return new URL(
        `${basePath}/${encodedPath}`,
        base.origin,
    );
}

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ path: string[] }> },
) {
    let upstream: Response | null = null;

    try {
        const { path } = await params;

        if (!isValidPath(path)) {
            return errorResponse("Not Found", 404);
        }

        const target = getTargetUrl(path);

        upstream = await fetch(target, {
            cache: "no-store",
            redirect: "manual",
            signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });

        if (!upstream.ok) {
            await upstream.body?.cancel();

            return errorResponse(
                upstream.status === 404
                    ? "Not Found"
                    : "File storage unavailable",
                upstream.status === 404 ? 404 : 502,
            );
        }

        const contentLengthHeader =
            upstream.headers.get("content-length");

        let contentLength: number | null = null;

        if (
            contentLengthHeader &&
            /^\d+$/.test(contentLengthHeader)
        ) {
            contentLength = Number(contentLengthHeader);
        }

        if (
            contentLength !== null &&
            (
                !Number.isSafeInteger(contentLength) ||
                contentLength > MAX_PUBLIC_FILE_SIZE
            )
        ) {
            await upstream.body?.cancel();

            return errorResponse("File too large", 413);
        }

        const upstreamMime = getUpstreamMime(
            upstream.headers.get("content-type"),
        );

        const isRasterImage =
            !!upstreamMime &&
            SAFE_INLINE_TYPES.has(upstreamMime);

        const isSvg = upstreamMime === SAFE_SVG_TYPE;

        const contentType =
            isRasterImage || isSvg
                ? upstreamMime
                : "application/octet-stream";

        const headers = new Headers({
            "Content-Type": contentType,
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "same-origin",
            "Cache-Control": "public, max-age=300",
        });

        if (!isRasterImage && !isSvg) {
            headers.set(
                "Content-Disposition",
                "attachment",
            );
        }

        if (isSvg) {
            headers.set(
                "Content-Security-Policy",
                "default-src 'none'; script-src 'none'; object-src 'none'; base-uri 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
            );
        }

        if (contentLength !== null) {
            headers.set(
                "Content-Length",
                String(contentLength),
            );
        }

        const body = upstream.body;

        if (!body) {
            return errorResponse("File not found", 404);
        }

        return new Response(body, {
            status: 200,
            headers,
        });
    } catch (error) {
        if (upstream?.body) {
            await upstream.body.cancel().catch(() => undefined);
        }

        console.error("[files] proxy error:", error);

        return errorResponse(
            "File storage unavailable",
            502,
        );
    }
}

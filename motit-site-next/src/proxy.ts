// src/proxy.ts
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";
import { randomUUID } from "crypto";

export default auth((req) => {
    const session = req.auth;
    const isAuthed = !!session?.user;
    const role = session?.user?.role ?? null;
    const pathname = req.nextUrl.pathname;

    // requestId для корреляции логов
    const requestId = req.headers.get("x-request-id") ?? randomUUID();

    // Сохраняем путь вместе с query-параметрами
    const currentPath = `${pathname}${req.nextUrl.search}`;

    // Авторизованный пользователь не должен оставаться на странице входа
    if (pathname === "/login" && isAuthed) {
        const from =
            req.nextUrl.searchParams.get("next") ??
            req.nextUrl.searchParams.get("from");

        let response: NextResponse;

        if (from && from.startsWith("/") && !from.startsWith("//")) {
            response = NextResponse.redirect(new URL(from, req.url));
        } else {
            response = NextResponse.redirect(new URL("/cabinet", req.url));
        }

        response.headers.set("x-request-id", requestId);
        return response;
    }

    // Доступ к админке: admin и worker
    if (pathname.startsWith("/admin")) {
        if (!isAuthed) {
            const url = new URL("/login", req.url);
            url.searchParams.set("from", currentPath);

            const response = NextResponse.redirect(url);
            response.headers.set("x-request-id", requestId);
            return response;
        }

        if (role !== "admin" && role !== "worker") {
            const response = NextResponse.redirect(
                new URL("/cabinet", req.url),
            );
            response.headers.set("x-request-id", requestId);
            return response;
        }
    }

    // Доступ к личному кабинету: любой авторизованный пользователь
    if (pathname.startsWith("/cabinet")) {
        if (!isAuthed) {
            const url = new URL("/login", req.url);
            url.searchParams.set("next", currentPath);

            const response = NextResponse.redirect(url);
            response.headers.set("x-request-id", requestId);
            return response;
        }
    }

    const response = NextResponse.next();
    response.headers.set("x-request-id", requestId);
    return response;
});

export const config = {
    matcher: ["/admin/:path*", "/cabinet/:path*", "/login", "/api/:path*"],
};

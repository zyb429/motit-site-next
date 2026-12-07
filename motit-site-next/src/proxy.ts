
import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const session = req.auth;
  const isAuthed = !!session?.user;
  const role = session?.user?.role ?? null;
  const pathname = req.nextUrl.pathname;

  // Сохраняем путь вместе с query-параметрами
  const currentPath = `${pathname}${req.nextUrl.search}`;

  // Авторизованный пользователь не должен оставаться на странице входа
  if (pathname === "/login" && isAuthed) {
    const from =
      req.nextUrl.searchParams.get("next") ??
      req.nextUrl.searchParams.get("from");

    if (from && from.startsWith("/") && !from.startsWith("//")) {
      return NextResponse.redirect(new URL(from, req.url));
    }

    return NextResponse.redirect(new URL("/cabinet", req.url));
  }

  // Доступ к админке: admin и worker
  if (pathname.startsWith("/admin")) {
    if (!isAuthed) {
      const url = new URL("/login", req.url);
      url.searchParams.set("from", currentPath);

      return NextResponse.redirect(url);
    }

    if (role !== "admin" && role !== "worker") {
      return NextResponse.redirect(new URL("/cabinet", req.url));
    }
  }

  // Доступ к личному кабинету: любой авторизованный пользователь
  if (pathname.startsWith("/cabinet")) {
    if (!isAuthed) {
      const url = new URL("/login", req.url);
      url.searchParams.set("next", currentPath);

      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/cabinet/:path*", "/login"],
};

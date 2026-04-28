// Next.js 16 переименовал `middleware.ts` → `proxy.ts`. Этот файл защищает
// все роуты, кроме `/login`, `/api/auth/*` и статики, редиректя
// неавторизованных пользователей на страницу входа.

import { auth } from "@/lib/auth";

const PUBLIC_PATHS = ["/login", "/api/auth"];

export default auth((req) => {
  const { nextUrl } = req;
  const isPublic = PUBLIC_PATHS.some((p) => nextUrl.pathname.startsWith(p));

  if (!req.auth && !isPublic) {
    const loginUrl = new URL("/login", nextUrl.origin);
    if (nextUrl.pathname !== "/") {
      loginUrl.searchParams.set("next", nextUrl.pathname + nextUrl.search);
    }
    return Response.redirect(loginUrl);
  }

  // Уже залогинен, но стоит на /login — отправляем на главную.
  if (req.auth && nextUrl.pathname === "/login") {
    return Response.redirect(new URL("/", nextUrl.origin));
  }
});

export const config = {
  // Матчим всё, кроме внутренностей Next и статики.
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp|txt|xml)).*)"],
};

// Next.js 16 renamed `middleware.ts` → `proxy.ts`. This file protects every
// route except `/login`, `/api/auth/*`, and static assets by redirecting
// unauthenticated users to the login page.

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

  // Already signed in but sitting on /login — bounce to home.
  if (req.auth && nextUrl.pathname === "/login") {
    return Response.redirect(new URL("/", nextUrl.origin));
  }
});

export const config = {
  // Match everything except Next internals and static files.
  matcher: ["/((?!_next/|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp|txt|xml)).*)"],
};

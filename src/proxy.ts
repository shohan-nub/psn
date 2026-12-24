import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/server/auth/constants";

/**
 * Lightweight network-boundary gate for `/admin/*` pages only.
 * Intentionally excludes `/api/*` so large streaming uploads (up to 500 MB)
 * are never buffered by the Next.js proxy layer. Full database-backed session
 * verification is additionally enforced in every Admin Server Component and
 * every `/api/admin/*` Route Handler.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoginRoute = pathname === "/admin/login";
  const hasSessionCookie = Boolean(
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value,
  );

  if (!isLoginRoute && !hasSessionCookie) {
    const loginUrl = new URL("/admin/login", request.url);
    if (pathname !== "/admin") {
      loginUrl.searchParams.set("next", pathname);
    }
    const redirectRes = NextResponse.redirect(loginUrl);
    redirectRes.headers.set("Cache-Control", "no-store");
    redirectRes.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirectRes;
  }

  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

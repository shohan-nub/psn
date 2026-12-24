import { NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE } from "@/server/auth/constants";
import {
  revokeCurrentSession,
  shouldUseSecureCookie,
} from "@/server/auth/session";

export async function POST(request: Request) {
  try {
    await revokeCurrentSession();
  } catch (err) {
    console.error("[admin/auth/logout] Session revoke error:", err);
  }

  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );

  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 0,
  });

  return response;
}

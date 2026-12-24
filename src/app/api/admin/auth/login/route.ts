import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, adminUsers } from "@/db";
import { verifyPassword } from "@/server/auth/password";
import {
  checkLoginRateLimit,
  clearFailedLogin,
  getClientIp,
  recordFailedLogin,
} from "@/server/auth/rateLimit";
import {
  createAdminSession,
  shouldUseSecureCookie,
} from "@/server/auth/session";
import { ADMIN_SESSION_COOKIE } from "@/server/auth/constants";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required.").max(256),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;
  const ip = getClientIp(request);

  const limit = checkLoginRateLimit(ip, email);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
        retryAfterSec: limit.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSec),
        },
      },
    );
  }

  try {
    const db = getDb();
    const [user] = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email))
      .limit(1);

    if (!user || !user.isActive) {
      recordFailedLogin(ip, email);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      recordFailedLogin(ip, email);
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    clearFailedLogin(ip, email);

    const session = await createAdminSession({
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
    });

    const response = NextResponse.json(
      {
        ok: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );

    response.cookies.set({
      name: ADMIN_SESSION_COOKIE,
      value: session.rawToken,
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(request),
      path: "/",
      expires: session.expiresAt,
    });

    return response;
  } catch (err) {
    console.error("[admin/auth/login] Error:", err);
    return NextResponse.json(
      { error: "Authentication service unavailable. Verify MariaDB connection." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

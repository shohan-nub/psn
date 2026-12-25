import { cookies } from "next/headers";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, adminUsers } from "@/db";
import { verifyDummyPassword, verifyPassword } from "@/server/auth/password";
import {
  checkLoginRateLimit,
  clearFailedLogin,
  getClientIp,
  recordFailedLogin,
} from "@/server/auth/rateLimit";
import {
  buildSessionCookieOptions,
  createAdminSession,
  verifySameOrigin,
} from "@/server/auth/session";
import { ADMIN_SESSION_COOKIE } from "@/server/auth/constants";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
} from "@/server/http/api";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(191),
  password: z.string().min(1, "Password is required.").max(256),
});

export async function POST(request: Request) {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return apiError(
      originCheck.reason ?? "Cross-origin login request rejected.",
      403,
      { code: "CSRF_ORIGIN_REJECTED" },
    );
  }

  const bodyRes = await readJsonBody(request, 8 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = loginSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid credentials.",
      400,
      { code: "VALIDATION_ERROR" },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;
  const ip = getClientIp(request);

  const limit = checkLoginRateLimit(ip, email);
  if (!limit.allowed) {
    return apiError(
      `Too many failed login attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
      429,
      {
        code: "RATE_LIMITED",
        extra: { retryAfterSec: limit.retryAfterSec },
        headers: { "Retry-After": String(limit.retryAfterSec) },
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
      // Constant-time Argon2id work prevents email enumeration by latency.
      await verifyDummyPassword(password);
      recordFailedLogin(ip, email);
      return apiError("Invalid email or password.", 401, {
        code: "INVALID_CREDENTIALS",
      });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      recordFailedLogin(ip, email);
      return apiError("Invalid email or password.", 401, {
        code: "INVALID_CREDENTIALS",
      });
    }

    clearFailedLogin(ip, email);

    const cookieStore = await cookies();
    const priorSessionToken =
      cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? null;

    const session = await createAdminSession({
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent"),
      priorSessionToken,
    });

    const response = apiJson({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });

    response.cookies.set(
      buildSessionCookieOptions(request, session.rawToken, session.expiresAt),
    );

    return response;
  } catch (err) {
    return handleApiError(
      "admin/auth/login",
      err,
      "Authentication service unavailable. Verify MariaDB connection.",
    );
  }
}

import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { getDb, adminSessions, adminUsers, type DbOrTx } from "@/db";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_TTL_MS } from "./constants";

const ALLOWED_ADMIN_ROLES = new Set(["admin", "superadmin"]);

export interface AuthenticatedAdminUser {
  id: number;
  email: string;
  name: string;
  role: string;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface ActiveAdminSession {
  sessionId: number;
  expiresAt: Date;
  user: AuthenticatedAdminUser;
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function shouldUseSecureCookie(request?: Request): boolean {
  const override = process.env.SESSION_COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;

  if (request) {
    const forwardedProto = request.headers.get("x-forwarded-proto");
    if (forwardedProto) {
      return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
    }
    try {
      const parsed = new URL(request.url);
      if (parsed.protocol === "https:") return true;
      if (
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "::1"
      ) {
        return false;
      }
    } catch {
      // fall through
    }
  }

  return process.env.NODE_ENV === "production";
}

export function buildSessionCookieOptions(
  request: Request,
  rawToken: string,
  expiresAt: Date,
) {
  return {
    name: ADMIN_SESSION_COOKIE,
    value: rawToken,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: shouldUseSecureCookie(request),
    path: "/",
    expires: expiresAt,
  };
}

export function buildClearSessionCookieOptions(request: Request) {
  return {
    name: ADMIN_SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: shouldUseSecureCookie(request),
    path: "/",
    maxAge: 0,
  };
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  try {
    allowed.add(new URL(request.url).origin.toLowerCase());
  } catch {
    // ignore malformed URL
  }

  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();

  if (host) {
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      (shouldUseSecureCookie(request) ? "https" : "http");
    allowed.add(`${proto}://${host}`.toLowerCase());
    // Also permit matching host with the current request protocol on local reverse proxies
    try {
      const reqProto = new URL(request.url).protocol.replace(/:$/, "");
      allowed.add(`${reqProto}://${host}`.toLowerCase());
    } catch {
      // ignore
    }
  }

  for (const configured of [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.APP_URL,
  ]) {
    if (!configured) continue;
    try {
      allowed.add(new URL(configured.trim()).origin.toLowerCase());
    } catch {
      // ignore invalid env URL
    }
  }

  return allowed;
}

/**
 * Defense-in-depth CSRF & Origin verification for cookie-authenticated admin
 * mutations (`POST`, `PUT`, `PATCH`, `DELETE`).
 *
 * - Unconditionally blocks `Sec-Fetch-Site: cross-site`.
 * - When `Origin` is present, enforces exact origin match against Host/URL.
 * - When `Origin` is absent and `Referer` is present, validates `Referer` origin.
 * - Allows same-origin browser requests and non-browser API clients that do
 *   not send cross-site browser headers.
 */
export function verifySameOrigin(request: Request): {
  ok: boolean;
  reason?: string;
} {
  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site") {
    return { ok: false, reason: "Cross-site state-changing request rejected." };
  }

  const originHeader = request.headers.get("origin")?.trim();
  const allowedOrigins = getAllowedOrigins(request);

  if (originHeader) {
    if (originHeader.toLowerCase() === "null") {
      return { ok: false, reason: "Null origin is not allowed." };
    }
    try {
      const parsedOrigin = new URL(originHeader).origin.toLowerCase();
      if (!allowedOrigins.has(parsedOrigin)) {
        return { ok: false, reason: "Request origin mismatch." };
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: "Malformed Origin header." };
    }
  }

  const refererHeader = request.headers.get("referer")?.trim();
  if (refererHeader) {
    try {
      const parsedReferer = new URL(refererHeader).origin.toLowerCase();
      if (!allowedOrigins.has(parsedReferer)) {
        return { ok: false, reason: "Request referer origin mismatch." };
      }
    } catch {
      return { ok: false, reason: "Malformed Referer header." };
    }
  }

  return { ok: true };
}

export async function createAdminSession(
  params: {
    userId: number;
    ipAddress: string | null;
    userAgent: string | null;
    priorSessionToken?: string | null;
  },
  dbOverride?: DbOrTx,
): Promise<{ rawToken: string; expiresAt: Date; sessionId: number }> {
  const run = async (tx: DbOrTx) => {
    const rawToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TTL_MS);

    // Prevent session fixation: invalidate any preexisting session cookie on login.
    if (params.priorSessionToken && params.priorSessionToken.length >= 20) {
      await tx
        .delete(adminSessions)
        .where(
          eq(adminSessions.tokenHash, hashSessionToken(params.priorSessionToken)),
        );
    }

    // Clean up expired sessions for this user opportunistically.
    await tx
      .delete(adminSessions)
      .where(
        and(
          eq(adminSessions.userId, params.userId),
          lt(adminSessions.expiresAt, now),
        ),
      );

    const [insertRes] = await tx.insert(adminSessions).values({
      userId: params.userId,
      tokenHash,
      ipAddress: params.ipAddress?.slice(0, 64) ?? null,
      userAgent: params.userAgent?.slice(0, 512) ?? null,
      expiresAt,
    });

    await tx
      .update(adminUsers)
      .set({ lastLoginAt: now })
      .where(eq(adminUsers.id, params.userId));

    return {
      rawToken,
      expiresAt,
      sessionId: Number(insertRes.insertId),
    };
  };

  if (dbOverride) {
    return run(dbOverride);
  }
  return getDb().transaction(run);
}

/**
 * Atomically revokes all existing sessions for `userId` and issues a freshly
 * generated session token (used after sensitive credential changes).
 */
export async function rotateAllUserSessions(
  params: {
    userId: number;
    ipAddress: string | null;
    userAgent: string | null;
  },
  tx: DbOrTx,
): Promise<{ rawToken: string; expiresAt: Date; sessionId: number }> {
  await tx
    .delete(adminSessions)
    .where(eq(adminSessions.userId, params.userId));
  return createAdminSession(params, tx);
}

export async function getAdminSession(): Promise<ActiveAdminSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 20 || rawToken.length > 256) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const db = getDb();

  const [row] = await db
    .select({
      sessionId: adminSessions.id,
      expiresAt: adminSessions.expiresAt,
      userId: adminUsers.id,
      email: adminUsers.email,
      name: adminUsers.name,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdAt: adminUsers.createdAt,
    })
    .from(adminSessions)
    .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
    .where(
      and(
        eq(adminSessions.tokenHash, tokenHash),
        gt(adminSessions.expiresAt, now),
        eq(adminUsers.isActive, true),
      ),
    )
    .limit(1);

  if (!row || !ALLOWED_ADMIN_ROLES.has(row.role.toLowerCase())) {
    return null;
  }

  return {
    sessionId: row.sessionId,
    expiresAt: row.expiresAt,
    user: {
      id: row.userId,
      email: row.email,
      name: row.name,
      role: row.role,
      lastLoginAt: row.lastLoginAt,
      createdAt: row.createdAt,
    },
  };
}

/**
 * Enforces authentication inside a Next.js 16 Server Component (called inside a
 * `<Suspense>` boundary to work cleanly with `cacheComponents: true`).
 */
export async function requireAdminPage(): Promise<ActiveAdminSession> {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}

/**
 * Enforces authentication inside an API Route Handler.
 */
export async function requireAdminApi(): Promise<ActiveAdminSession | null> {
  return getAdminSession();
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 20) return;

  const tokenHash = hashSessionToken(rawToken);
  const db = getDb();
  await db
    .delete(adminSessions)
    .where(eq(adminSessions.tokenHash, tokenHash));
}

export async function revokeOtherSessions(
  userId: number,
  keepSessionId: number,
  dbOverride?: DbOrTx,
): Promise<void> {
  const db = dbOverride ?? getDb();
  await db
    .delete(adminSessions)
    .where(
      and(
        eq(adminSessions.userId, userId),
        ne(adminSessions.id, keepSessionId),
      ),
    );
}

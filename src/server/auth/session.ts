import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { getDb, adminSessions, adminUsers } from "@/db";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_TTL_MS } from "./constants";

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
      return forwardedProto.split(",")[0]?.trim() === "https";
    }
    try {
      const parsed = new URL(request.url);
      if (parsed.protocol === "https:") return true;
      if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
        return false;
      }
    } catch {
      // fall through
    }
  }

  return process.env.NODE_ENV === "production";
}

export async function createAdminSession(params: {
  userId: number;
  ipAddress: string | null;
  userAgent: string | null;
}): Promise<{ rawToken: string; expiresAt: Date; sessionId: number }> {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ADMIN_SESSION_TTL_MS);

  // Clean up expired sessions for this user opportunistically.
  await db
    .delete(adminSessions)
    .where(
      and(
        eq(adminSessions.userId, params.userId),
        lt(adminSessions.expiresAt, now),
      ),
    );

  const [insertRes] = await db.insert(adminSessions).values({
    userId: params.userId,
    tokenHash,
    ipAddress: params.ipAddress?.slice(0, 64) ?? null,
    userAgent: params.userAgent?.slice(0, 512) ?? null,
    expiresAt,
  });

  await db
    .update(adminUsers)
    .set({ lastLoginAt: now })
    .where(eq(adminUsers.id, params.userId));

  return {
    rawToken,
    expiresAt,
    sessionId: Number(insertRes.insertId),
  };
}

export async function getAdminSession(): Promise<ActiveAdminSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 20) {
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

  if (!row) {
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
  if (!rawToken) return;

  const tokenHash = hashSessionToken(rawToken);
  const db = getDb();
  await db
    .delete(adminSessions)
    .where(eq(adminSessions.tokenHash, tokenHash));
}

export async function revokeOtherSessions(
  userId: number,
  keepSessionId: number,
): Promise<void> {
  const db = getDb();
  await db
    .delete(adminSessions)
    .where(
      and(
        eq(adminSessions.userId, userId),
        ne(adminSessions.id, keepSessionId),
      ),
    );
}

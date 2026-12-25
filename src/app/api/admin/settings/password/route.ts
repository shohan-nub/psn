import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, adminUsers } from "@/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  checkPasswordChangeRateLimit,
  clearFailedPasswordChange,
  getClientIp,
  recordFailedPasswordChange,
} from "@/server/auth/rateLimit";
import {
  buildSessionCookieOptions,
  rotateAllUserSessions,
} from "@/server/auth/session";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  requireAuthorizedAdmin,
} from "@/server/http/api";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(256),
  newPassword: z
    .string()
    .min(10, "New password must be at least 10 characters long.")
    .max(256),
  confirmPassword: z.string().min(1, "Please confirm your new password.").max(256),
});

export async function POST(request: Request) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const ip = getClientIp(request);

  const limit = checkPasswordChangeRateLimit(ip, session.user.id);
  if (!limit.allowed) {
    return apiError(
      `Too many incorrect password attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
      429,
      {
        code: "RATE_LIMITED",
        extra: { retryAfterSec: limit.retryAfterSec },
        headers: { "Retry-After": String(limit.retryAfterSec) },
      },
    );
  }

  const bodyRes = await readJsonBody(request, 16 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = passwordSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid password input.",
      400,
      { code: "VALIDATION_ERROR" },
    );
  }

  if (parsed.data.newPassword !== parsed.data.confirmPassword) {
    return apiError("New password and confirmation do not match.", 400, {
      code: "VALIDATION_ERROR",
    });
  }

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    return apiError(
      "New password must be different from your current password.",
      400,
      { code: "VALIDATION_ERROR" },
    );
  }

  try {
    const db = getDb();
    const [user] = await db
      .select({ id: adminUsers.id, passwordHash: adminUsers.passwordHash })
      .from(adminUsers)
      .where(eq(adminUsers.id, session.user.id))
      .limit(1);

    if (!user) {
      return apiError("Admin user not found.", 404);
    }

    const valid = await verifyPassword(
      user.passwordHash,
      parsed.data.currentPassword,
    );
    if (!valid) {
      recordFailedPasswordChange(ip, session.user.id);
      return apiError("Current password is incorrect.", 400, {
        code: "INVALID_CURRENT_PASSWORD",
      });
    }

    clearFailedPasswordChange(ip, session.user.id);
    const nextHash = await hashPassword(parsed.data.newPassword);

    // Atomically update password hash, invalidate all previous sessions, and
    // rotate the current session token to prevent session fixation.
    const rotated = await db.transaction(async (tx) => {
      await tx
        .update(adminUsers)
        .set({ passwordHash: nextHash })
        .where(eq(adminUsers.id, session.user.id));

      return rotateAllUserSessions(
        {
          userId: session.user.id,
          ipAddress: ip,
          userAgent: request.headers.get("user-agent"),
        },
        tx,
      );
    });

    const response = apiJson({ ok: true });
    response.cookies.set(
      buildSessionCookieOptions(request, rotated.rawToken, rotated.expiresAt),
    );
    return response;
  } catch (err) {
    return handleApiError(
      "api/admin/settings/password",
      err,
      "Failed to change password.",
    );
  }
}

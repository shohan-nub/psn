import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, adminUsers } from "@/db";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { requireAdminApi, revokeOtherSessions } from "@/server/auth/session";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(256),
  newPassword: z
    .string()
    .min(10, "New password must be at least 10 characters long.")
    .max(256),
  confirmPassword: z.string().min(1, "Please confirm your new password."),
});

export async function POST(request: Request) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid password input." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (parsed.data.newPassword !== parsed.data.confirmPassword) {
    return NextResponse.json(
      { error: "New password and confirmation do not match." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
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
      return NextResponse.json(
        { error: "Admin user not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const valid = await verifyPassword(
      user.passwordHash,
      parsed.data.currentPassword,
    );
    if (!valid) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const nextHash = await hashPassword(parsed.data.newPassword);

    await db
      .update(adminUsers)
      .set({ passwordHash: nextHash })
      .where(eq(adminUsers.id, session.user.id));

    await revokeOtherSessions(session.user.id, session.sessionId);

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/settings/password] POST error:", err);
    return NextResponse.json(
      { error: "Failed to change password." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { getDb, adminUsers } from "@/db";
import { requireAdminApi } from "@/server/auth/session";

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(120, "Display name is too long."),
  email: z.string().trim().email("Enter a valid email address.").max(191),
});

export async function PATCH(request: Request) {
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

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile values." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  try {
    const db = getDb();
    const [duplicate] = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(
        and(
          eq(adminUsers.email, normalizedEmail),
          ne(adminUsers.id, session.user.id),
        ),
      )
      .limit(1);

    if (duplicate) {
      return NextResponse.json(
        { error: "Another administrator already uses this email address." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    await db
      .update(adminUsers)
      .set({
        name: parsed.data.name,
        email: normalizedEmail,
      })
      .where(eq(adminUsers.id, session.user.id));

    return NextResponse.json(
      {
        ok: true,
        profile: {
          id: session.user.id,
          name: parsed.data.name,
          email: normalizedEmail,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/settings/profile] PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update admin profile." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

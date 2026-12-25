import { z } from "zod";
import { and, eq, ne } from "drizzle-orm";
import { getDb, adminUsers } from "@/db";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  requireAuthorizedAdmin,
} from "@/server/http/api";

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(120, "Display name is too long."),
  email: z.string().trim().email("Enter a valid email address.").max(191),
});

export async function PATCH(request: Request) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const bodyRes = await readJsonBody(request, 16 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = profileSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return apiError(
      parsed.error.issues[0]?.message ?? "Invalid profile values.",
      400,
      { code: "VALIDATION_ERROR" },
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  try {
    const db = getDb();

    const conflict = await db.transaction(async (tx) => {
      const [duplicate] = await tx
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
        return true;
      }

      await tx
        .update(adminUsers)
        .set({
          name: parsed.data.name,
          email: normalizedEmail,
        })
        .where(eq(adminUsers.id, session.user.id));

      return false;
    });

    if (conflict) {
      return apiError(
        "Another administrator already uses this email address.",
        409,
        { code: "EMAIL_CONFLICT" },
      );
    }

    return apiJson({
      ok: true,
      profile: {
        id: session.user.id,
        name: parsed.data.name,
        email: normalizedEmail,
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/settings/profile",
      err,
      "Failed to update admin profile.",
    );
  }
}

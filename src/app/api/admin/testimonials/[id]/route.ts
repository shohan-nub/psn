import { eq } from "drizzle-orm";
import { getDb, testimonials } from "@/db";
import { revalidatePublicTestimonials } from "@/server/cms/revalidate";
import {
  fetchEnrichedTestimonialById,
  updateTestimonialSchema,
  validateProfileMediaAsset,
} from "@/server/testimonials/validation";
import {
  apiError,
  apiJson,
  handleApiError,
  parsePositiveIntId,
  readJsonBody,
  requireAuthorizedAdmin,
} from "@/server/http/api";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const id = parsePositiveIntId(rawId);
  if (!id) {
    return apiError("Invalid testimonial id.", 400, { code: "INVALID_ID" });
  }

  try {
    const db = getDb();
    const item = await fetchEnrichedTestimonialById(db, id);
    if (!item) {
      return apiError("Testimonial not found.", 404);
    }

    return apiJson({ testimonial: item });
  } catch (err) {
    return handleApiError(
      "api/admin/testimonials/[id] GET",
      err,
      "Failed to load testimonial.",
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const { id: rawId } = await context.params;
  const id = parsePositiveIntId(rawId);
  if (!id) {
    return apiError("Invalid testimonial id.", 400, { code: "INVALID_ID" });
  }

  const bodyRes = await readJsonBody(request, 64 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = updateTestimonialSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return apiError(firstIssue?.message ?? "Invalid testimonial update.", 400, {
      code: "VALIDATION_ERROR",
    });
  }

  try {
    const db = getDb();
    const data = parsed.data;

    type PatchOutcome =
      | { kind: "not_found" }
      | { kind: "error"; status: number; message: string }
      | { kind: "ok" };

    const outcome = await db.transaction<PatchOutcome>(async (tx) => {
      const [existing] = await tx
        .select()
        .from(testimonials)
        .where(eq(testimonials.id, id))
        .for("update")
        .limit(1);

      if (!existing) {
        return { kind: "not_found" };
      }

      if (data.profileMediaId !== undefined) {
        const mediaCheck = await validateProfileMediaAsset(
          tx,
          data.profileMediaId,
        );
        if (!mediaCheck.ok) {
          return {
            kind: "error",
            status: mediaCheck.status,
            message: mediaCheck.error,
          };
        }
      }

      const nextIsPlaceholder =
        data.isPlaceholder !== undefined
          ? data.isPlaceholder
          : existing.isPlaceholder;

      const nextIsVerified = nextIsPlaceholder
        ? false
        : data.isVerified !== undefined
          ? data.isVerified
          : existing.isVerified;

      const updates: Partial<typeof testimonials.$inferInsert> = {
        updatedBy: session.user.id,
        isPlaceholder: nextIsPlaceholder,
        isVerified: nextIsVerified,
      };

      if (data.reviewerName !== undefined) {
        updates.reviewerName = data.reviewerName;
      }
      if (data.reviewerRole !== undefined) {
        updates.reviewerRole = data.reviewerRole;
      }
      if (data.companyName !== undefined) {
        updates.companyName = data.companyName;
      }
      if (data.reviewText !== undefined) {
        updates.reviewText = data.reviewText;
      }
      if (data.category !== undefined) {
        updates.category = data.category;
      }
      if (data.rating !== undefined) {
        updates.rating = data.rating;
      }
      if (data.profileMediaId !== undefined) {
        updates.profileMediaId = data.profileMediaId;
      }
      if (data.marqueeRow !== undefined) {
        updates.marqueeRow = data.marqueeRow;
      }
      if (data.displayOrder !== undefined) {
        updates.displayOrder = data.displayOrder;
      }
      if (data.isActive !== undefined) {
        updates.isActive = data.isActive;
      }
      if (data.isFeatured !== undefined) {
        updates.isFeatured = data.isFeatured;
      }

      await tx.update(testimonials).set(updates).where(eq(testimonials.id, id));
      return { kind: "ok" };
    });

    if (outcome.kind === "not_found") {
      return apiError("Testimonial not found.", 404);
    }
    if (outcome.kind === "error") {
      return apiError(outcome.message, outcome.status);
    }

    await revalidatePublicTestimonials();
    const updated = await fetchEnrichedTestimonialById(db, id);
    return apiJson({ testimonial: updated });
  } catch (err) {
    return handleApiError(
      "api/admin/testimonials/[id] PATCH",
      err,
      "Failed to update testimonial.",
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const id = parsePositiveIntId(rawId);
  if (!id) {
    return apiError("Invalid testimonial id.", 400, { code: "INVALID_ID" });
  }

  try {
    const db = getDb();
    const deleted = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: testimonials.id })
        .from(testimonials)
        .where(eq(testimonials.id, id))
        .for("update")
        .limit(1);

      if (!existing) return false;

      // Deletes only the testimonial row; profile media asset remains safely in Media Library.
      await tx.delete(testimonials).where(eq(testimonials.id, id));
      return true;
    });

    if (!deleted) {
      return apiError("Testimonial not found.", 404);
    }

    await revalidatePublicTestimonials();
    return apiJson({ ok: true, deletedId: id });
  } catch (err) {
    return handleApiError(
      "api/admin/testimonials/[id] DELETE",
      err,
      "Failed to delete testimonial.",
    );
  }
}

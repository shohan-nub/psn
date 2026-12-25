import { desc, eq, or } from "drizzle-orm";
import {
  getDb,
  mediaAssets,
  mediaProcessingJobs,
  mediaSlots,
  testimonials,
} from "@/db";
import { safeDeleteStoredFile } from "@/server/media/storage";
import { revalidatePublicCms } from "@/server/cms/revalidate";
import {
  apiError,
  apiJson,
  handleApiError,
  parsePositiveIntId,
  requireAuthorizedAdmin,
  serializeAdminMediaAsset,
} from "@/server/http/api";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const assetId = parsePositiveIntId(rawId);
  if (!assetId) {
    return apiError("Invalid asset id.", 400, { code: "INVALID_ID" });
  }

  try {
    const db = getDb();
    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (!asset) {
      return apiError("Media asset not found.", 404);
    }

    const [jobs, slots] = await Promise.all([
      db
        .select()
        .from(mediaProcessingJobs)
        .where(eq(mediaProcessingJobs.assetId, assetId))
        .orderBy(desc(mediaProcessingJobs.id))
        .limit(10),
      db
        .select({
          id: mediaSlots.id,
          sectionKey: mediaSlots.sectionKey,
          sectionLabel: mediaSlots.sectionLabel,
          slotKey: mediaSlots.slotKey,
          slotLabel: mediaSlots.slotLabel,
        })
        .from(mediaSlots)
        .where(eq(mediaSlots.assetId, assetId)),
    ]);

    return apiJson({
      asset: serializeAdminMediaAsset(asset),
      jobs,
      assignedSlots: slots,
    });
  } catch (err) {
    return handleApiError(
      "api/admin/media/[id] GET",
      err,
      "Failed to load media asset.",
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
  const assetId = parsePositiveIntId(rawId);
  if (!assetId) {
    return apiError("Invalid asset id.", 400, { code: "INVALID_ID" });
  }

  try {
    const db = getDb();

    type DeleteOutcome =
      | { kind: "not_found" }
      | { kind: "conflict"; message: string }
      | {
          kind: "deleted";
          paths: [string | null, string | null, string | null];
        };

    const outcome = await db.transaction<DeleteOutcome>(async (tx) => {
      const [asset] = await tx
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .for("update")
        .limit(1);

      if (!asset) {
        return { kind: "not_found" };
      }

      const referencedSlots = await tx
        .select({
          id: mediaSlots.id,
          sectionLabel: mediaSlots.sectionLabel,
          slotLabel: mediaSlots.slotLabel,
          assetId: mediaSlots.assetId,
          defaultAssetId: mediaSlots.defaultAssetId,
        })
        .from(mediaSlots)
        .where(
          or(
            eq(mediaSlots.assetId, assetId),
            eq(mediaSlots.defaultAssetId, assetId),
          ),
        );

      const activeRefs = referencedSlots.filter((s) => s.assetId === assetId);
      const defaultRefs = referencedSlots.filter(
        (s) => s.defaultAssetId === assetId,
      );

      if (defaultRefs.length > 0) {
        const names = defaultRefs
          .slice(0, 3)
          .map((s) => `${s.sectionLabel} · ${s.slotLabel}`)
          .join(", ");
        return {
          kind: "conflict",
          message: `This asset is the protected website default fallback for ${defaultRefs.length} slot(s) (${names}${defaultRefs.length > 3 ? ", …" : ""}) and cannot be deleted.`,
        };
      }

      if (activeRefs.length > 0) {
        const names = activeRefs
          .slice(0, 3)
          .map((s) => `${s.sectionLabel} · ${s.slotLabel}`)
          .join(", ");
        return {
          kind: "conflict",
          message: `This asset is currently assigned to ${activeRefs.length} active website slot(s) (${names}${activeRefs.length > 3 ? ", …" : ""}). Unassign or replace those slots before deleting.`,
        };
      }

      const referencedTestimonials = await tx
        .select({
          id: testimonials.id,
          reviewerName: testimonials.reviewerName,
        })
        .from(testimonials)
        .where(eq(testimonials.profileMediaId, assetId));

      if (referencedTestimonials.length > 0) {
        const names = referencedTestimonials
          .slice(0, 3)
          .map((t) => t.reviewerName)
          .join(", ");
        return {
          kind: "conflict",
          message: `This image is currently used as a profile photo on ${referencedTestimonials.length} testimonial(s) (${names}${referencedTestimonials.length > 3 ? ", …" : ""}). Remove or change those profile photos in Testimonials before deleting.`,
        };
      }

      await tx.delete(mediaAssets).where(eq(mediaAssets.id, assetId));

      return {
        kind: "deleted",
        paths: [
          asset.originalRelPath,
          asset.processedRelPath,
          asset.posterRelPath,
        ],
      };
    });

    if (outcome.kind === "not_found") {
      return apiError("Media asset not found.", 404);
    }

    if (outcome.kind === "conflict") {
      return apiError(outcome.message, 409, { code: "RESOURCE_IN_USE" });
    }

    await Promise.all(outcome.paths.map((p) => safeDeleteStoredFile(p)));
    await revalidatePublicCms();

    return apiJson({ ok: true, deletedId: assetId });
  } catch (err) {
    return handleApiError(
      "api/admin/media/[id] DELETE",
      err,
      "Failed to delete media asset.",
    );
  }
}

import { and, eq, inArray, or } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots, testimonials } from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { revalidatePublicCms } from "@/server/cms/revalidate";
import { safeDeleteStoredFile } from "@/server/media/storage";
import { streamMultipartUploadToDisk } from "@/server/media/streamUpload";
import {
  enqueueVideoProcessingJob,
  triggerInProcessMediaWorker,
} from "@/server/media/videoWorker";
import {
  apiError,
  apiJson,
  handleApiError,
  parsePositiveIntId,
  requireAuthorizedAdmin,
  serializeAdminMediaAsset,
} from "@/server/http/api";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const { id: rawId } = await context.params;
  const assetId = parsePositiveIntId(rawId);
  if (!assetId) {
    return apiError("Invalid asset id.", 400, { code: "INVALID_ID" });
  }

  let newUploadedRelPath: string | null = null;

  try {
    const db = getDb();
    const [[existingPrecheck], config] = await Promise.all([
      db
        .select({ id: mediaAssets.id })
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .limit(1),
      getCmsRuntimeConfig(db),
    ]);

    if (!existingPrecheck) {
      return apiError("Media asset not found.", 404);
    }

    // Stream & validate signature before opening a DB lock transaction.
    const uploaded = await streamMultipartUploadToDisk(request, {
      maxUploadBytes: config.maxUploadBytes,
    });
    newUploadedRelPath = uploaded.originalRelPath;

    type ReplaceOutcome =
      | { kind: "not_found" }
      | { kind: "bad_request"; message: string }
      | {
          kind: "replaced_default";
          asset: ReturnType<typeof serializeAdminMediaAsset> | null;
          jobId: number | null;
          reassignedSlotCount: number;
          shouldRevalidate: boolean;
        }
      | {
          kind: "replaced_in_place";
          asset: ReturnType<typeof serializeAdminMediaAsset> | null;
          jobId: number | null;
          supersededPaths: [string | null, string | null, string | null];
          shouldRevalidate: boolean;
        };

    const outcome = await db.transaction<ReplaceOutcome>(async (tx) => {
      const [existing] = await tx
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .for("update")
        .limit(1);

      if (!existing) {
        return { kind: "not_found" };
      }

      const referencingSlots = await tx
        .select({
          id: mediaSlots.id,
          sectionLabel: mediaSlots.sectionLabel,
          slotLabel: mediaSlots.slotLabel,
          acceptedKind: mediaSlots.acceptedKind,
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

      const activeSlots = referencingSlots.filter((s) => s.assetId === assetId);
      const defaultSlots = referencingSlots.filter(
        (s) => s.defaultAssetId === assetId,
      );

      const testimonialRefs = await tx
        .select({
          id: testimonials.id,
          reviewerName: testimonials.reviewerName,
        })
        .from(testimonials)
        .where(eq(testimonials.profileMediaId, assetId));

      if (testimonialRefs.length > 0 && uploaded.kind !== "image") {
        const names = testimonialRefs
          .slice(0, 3)
          .map((t) => t.reviewerName)
          .join(", ");
        return {
          kind: "bad_request",
          message: `Cannot replace this image with a video because it is used as a profile photograph on testimonial(s): ${names}${testimonialRefs.length > 3 ? ", …" : ""}. Profile photos accept images only.`,
        };
      }

      const incompatibleSlots = activeSlots.filter(
        (s) => s.acceptedKind !== "any" && s.acceptedKind !== uploaded.kind,
      );

      if (incompatibleSlots.length > 0) {
        const slotNames = incompatibleSlots
          .slice(0, 3)
          .map((s) => `${s.sectionLabel} · ${s.slotLabel}`)
          .join(", ");
        const more =
          incompatibleSlots.length > 3
            ? ` (+${incompatibleSlots.length - 3} more)`
            : "";
        return {
          kind: "bad_request",
          message: `Cannot replace this asset with a ${uploaded.kind} because it is assigned to ${incompatibleSlots[0]!.acceptedKind}-only slot(s): ${slotNames}${more}. Use Section Manager → Change Media to update individual slots.`,
        };
      }

      const nextStatus = uploaded.kind === "image" ? "ready" : "uploaded";

      if (defaultSlots.length > 0) {
        const [inserted] = await tx.insert(mediaAssets).values({
          publicId: uploaded.publicId,
          kind: uploaded.kind,
          status: nextStatus,
          originalFilename: uploaded.originalFilename,
          mimeType: uploaded.mimeType,
          extension: uploaded.extension,
          byteSize: uploaded.byteSize,
          width: uploaded.width,
          height: uploaded.height,
          originalRelPath: uploaded.originalRelPath,
          uploadedBy: session.user.id,
        });

        const newAssetId = Number(inserted.insertId);
        let jobId: number | null = null;

        if (uploaded.kind === "video") {
          jobId = await enqueueVideoProcessingJob(
            tx,
            newAssetId,
            config.maxVideoClipSeconds,
          );
        }

        if (activeSlots.length > 0) {
          const activeSlotIds = activeSlots.map((s) => s.id);
          await tx
            .update(mediaSlots)
            .set({
              assetId: newAssetId,
              updatedBy: session.user.id,
            })
            .where(
              and(
                inArray(mediaSlots.id, activeSlotIds),
                eq(mediaSlots.assetId, assetId),
              ),
            );
        }

        const [created] = await tx
          .select()
          .from(mediaAssets)
          .where(eq(mediaAssets.id, newAssetId))
          .limit(1);

        return {
          kind: "replaced_default",
          asset: created ? serializeAdminMediaAsset(created) : null,
          jobId,
          reassignedSlotCount: activeSlots.length,
          shouldRevalidate: activeSlots.length > 0,
        };
      }

      // Standard in-place replacement for non-default library assets
      await tx
        .update(mediaAssets)
        .set({
          publicId: uploaded.publicId,
          kind: uploaded.kind,
          status: nextStatus,
          originalFilename: uploaded.originalFilename,
          mimeType: uploaded.mimeType,
          extension: uploaded.extension,
          byteSize: uploaded.byteSize,
          processedByteSize: null,
          width: uploaded.width,
          height: uploaded.height,
          originalDurationSec: null,
          processedDurationSec: null,
          videoCodec: null,
          originalRelPath: uploaded.originalRelPath,
          processedRelPath: null,
          posterRelPath: null,
          errorMessage: null,
          uploadedBy: session.user.id,
        })
        .where(eq(mediaAssets.id, assetId));

      let jobId: number | null = null;
      if (uploaded.kind === "video") {
        jobId = await enqueueVideoProcessingJob(
          tx,
          assetId,
          config.maxVideoClipSeconds,
        );
      }

      const [updated] = await tx
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .limit(1);

      return {
        kind: "replaced_in_place",
        asset: updated ? serializeAdminMediaAsset(updated) : null,
        jobId,
        supersededPaths: [
          existing.originalRelPath,
          existing.processedRelPath,
          existing.posterRelPath,
        ],
        shouldRevalidate:
          activeSlots.length > 0 || testimonialRefs.length > 0,
      };
    });

    if (outcome.kind === "not_found") {
      await safeDeleteStoredFile(newUploadedRelPath);
      return apiError("Media asset not found.", 404);
    }

    if (outcome.kind === "bad_request") {
      await safeDeleteStoredFile(newUploadedRelPath);
      return apiError(outcome.message, 400, { code: "INCOMPATIBLE_MEDIA_TYPE" });
    }

    // DB transaction succeeded — retain newly committed file.
    newUploadedRelPath = null;

    if (outcome.kind === "replaced_in_place") {
      await Promise.all(
        outcome.supersededPaths.map((p) => safeDeleteStoredFile(p)),
      );
    }

    if (outcome.jobId !== null) {
      triggerInProcessMediaWorker();
    }

    if (outcome.shouldRevalidate) {
      await revalidatePublicCms();
    }

    if (outcome.kind === "replaced_default") {
      return apiJson({
        asset: outcome.asset,
        jobId: outcome.jobId,
        preservedDefault: true,
        reassignedSlotCount: outcome.reassignedSlotCount,
      });
    }

    return apiJson({
      asset: outcome.asset,
      jobId: outcome.jobId,
      preservedDefault: false,
    });
  } catch (err) {
    if (newUploadedRelPath) {
      await safeDeleteStoredFile(newUploadedRelPath);
    }
    return handleApiError(
      "api/admin/media/[id]/replace",
      err,
      "Failed to replace media asset.",
    );
  }
}

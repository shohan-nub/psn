import { NextResponse } from "next/server";
import { and, eq, inArray, or } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots, testimonials } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { revalidatePublicCms } from "@/server/cms/revalidate";
import { safeDeleteStoredFile } from "@/server/media/storage";
import {
  streamMultipartUploadToDisk,
  UploadError,
} from "@/server/media/streamUpload";
import {
  enqueueVideoProcessingJob,
  triggerInProcessMediaWorker,
} from "@/server/media/videoWorker";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id: rawId } = await context.params;
  const assetId = Number.parseInt(rawId, 10);
  if (!Number.isFinite(assetId) || assetId <= 0 || String(assetId) !== rawId) {
    return NextResponse.json(
      { error: "Invalid asset id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Media asset not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const config = await getCmsRuntimeConfig(db);

    // Allow either image or video upload; validate compatibility against assigned slots below.
    const uploaded = await streamMultipartUploadToDisk(request, {
      maxUploadBytes: config.maxUploadBytes,
    });

    const referencingSlots = await db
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

    const testimonialRefs = await db
      .select({
        id: testimonials.id,
        reviewerName: testimonials.reviewerName,
      })
      .from(testimonials)
      .where(eq(testimonials.profileMediaId, assetId));

    if (testimonialRefs.length > 0 && uploaded.kind !== "image") {
      await safeDeleteStoredFile(uploaded.originalRelPath);
      const names = testimonialRefs
        .slice(0, 3)
        .map((t) => t.reviewerName)
        .join(", ");
      return NextResponse.json(
        {
          error: `Cannot replace this image with a video because it is used as a profile photograph on testimonial(s): ${names}${testimonialRefs.length > 3 ? ", …" : ""}. Profile photos accept images only.`,
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    // If changing media type (image <-> video), verify EVERY currently assigned slot accepts the new kind.
    const incompatibleSlots = activeSlots.filter(
      (s) => s.acceptedKind !== "any" && s.acceptedKind !== uploaded.kind,
    );

    if (incompatibleSlots.length > 0) {
      await safeDeleteStoredFile(uploaded.originalRelPath);
      const slotNames = incompatibleSlots
        .slice(0, 3)
        .map((s) => `${s.sectionLabel} · ${s.slotLabel}`)
        .join(", ");
      const more =
        incompatibleSlots.length > 3
          ? ` (+${incompatibleSlots.length - 3} more)`
          : "";
      return NextResponse.json(
        {
          error: `Cannot replace this asset with a ${uploaded.kind} because it is assigned to ${incompatibleSlots[0]!.acceptedKind}-only slot(s): ${slotNames}${more}. Use Section Manager → Change Media to update individual slots.`,
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const nextStatus = uploaded.kind === "image" ? "ready" : "uploaded";

    // Protect original imported default assets so Restore Default never loses the original media:
    // create a fresh asset for the replacement file and move active slot assignments to it.
    if (defaultSlots.length > 0) {
      const [inserted] = await db.insert(mediaAssets).values({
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
          db,
          newAssetId,
          config.maxVideoClipSeconds,
        );
        triggerInProcessMediaWorker();
      }

      if (activeSlots.length > 0) {
        const activeSlotIds = activeSlots.map((s) => s.id);
        await db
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
        await revalidatePublicCms();
      }

      const [created] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, newAssetId))
        .limit(1);

      return NextResponse.json(
        {
          asset: created,
          jobId,
          preservedDefault: true,
          reassignedSlotCount: activeSlots.length,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    // Standard in-place replacement for non-default library assets (supports image <-> video switch)
    await db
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

    // Delete superseded disk files after DB commit
    await Promise.all([
      safeDeleteStoredFile(existing.originalRelPath),
      safeDeleteStoredFile(existing.processedRelPath),
      safeDeleteStoredFile(existing.posterRelPath),
    ]);

    let jobId: number | null = null;
    if (uploaded.kind === "video") {
      jobId = await enqueueVideoProcessingJob(
        db,
        assetId,
        config.maxVideoClipSeconds,
      );
      triggerInProcessMediaWorker();
    }

    const [updated] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (activeSlots.length > 0 || testimonialRefs.length > 0) {
      await revalidatePublicCms();
    }

    return NextResponse.json(
      { asset: updated, jobId, preservedDefault: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof UploadError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[api/admin/media/[id]/replace] POST error:", err);
    return NextResponse.json(
      { error: "Failed to replace media asset." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

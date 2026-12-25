import { and, eq, inArray } from "drizzle-orm";
import { getDb, mediaAssets, mediaProcessingJobs } from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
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
} from "@/server/http/api";

export async function POST(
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
    const config = await getCmsRuntimeConfig(db);

    type RetryOutcome =
      | { kind: "not_found" }
      | { kind: "not_video" }
      | { kind: "already_active"; jobId: number }
      | { kind: "queued"; jobId: number };

    const outcome = await db.transaction<RetryOutcome>(async (tx) => {
      const [asset] = await tx
        .select({ id: mediaAssets.id, kind: mediaAssets.kind })
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .for("update")
        .limit(1);

      if (!asset) return { kind: "not_found" };
      if (asset.kind !== "video") return { kind: "not_video" };

      const [activeJob] = await tx
        .select({ id: mediaProcessingJobs.id })
        .from(mediaProcessingJobs)
        .where(
          and(
            eq(mediaProcessingJobs.assetId, assetId),
            inArray(mediaProcessingJobs.status, ["uploaded", "processing"]),
          ),
        )
        .limit(1);

      if (activeJob) {
        return { kind: "already_active", jobId: activeJob.id };
      }

      await tx
        .update(mediaAssets)
        .set({ status: "uploaded", errorMessage: null })
        .where(eq(mediaAssets.id, assetId));

      const jobId = await enqueueVideoProcessingJob(
        tx,
        assetId,
        config.maxVideoClipSeconds,
      );
      return { kind: "queued", jobId };
    });

    if (outcome.kind === "not_found") {
      return apiError("Media asset not found.", 404);
    }
    if (outcome.kind === "not_video") {
      return apiError(
        "Only video assets can be queued for FFmpeg processing.",
        400,
      );
    }
    if (outcome.kind === "already_active") {
      triggerInProcessMediaWorker();
      return apiError(
        "A video processing job is already queued or running for this asset.",
        409,
        { code: "JOB_ALREADY_ACTIVE", extra: { jobId: outcome.jobId } },
      );
    }

    triggerInProcessMediaWorker();
    return apiJson({ ok: true, jobId: outcome.jobId });
  } catch (err) {
    return handleApiError(
      "api/admin/media/[id]/retry",
      err,
      "Failed to queue video retry.",
    );
  }
}

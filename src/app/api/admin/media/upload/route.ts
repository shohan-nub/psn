import { eq } from "drizzle-orm";
import { getDb, mediaAssets } from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { safeDeleteStoredFile } from "@/server/media/storage";
import { streamMultipartUploadToDisk } from "@/server/media/streamUpload";
import {
  enqueueVideoProcessingJob,
  triggerInProcessMediaWorker,
} from "@/server/media/videoWorker";
import {
  apiJson,
  handleApiError,
  requireAuthorizedAdmin,
  serializeAdminMediaAsset,
} from "@/server/http/api";

export async function POST(request: Request) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  let uploadedRelPath: string | null = null;

  try {
    const db = getDb();
    const config = await getCmsRuntimeConfig(db);

    const uploaded = await streamMultipartUploadToDisk(request, {
      maxUploadBytes: config.maxUploadBytes,
    });
    uploadedRelPath = uploaded.originalRelPath;

    const initialStatus = uploaded.kind === "image" ? "ready" : "uploaded";

    const { created, jobId } = await db.transaction(async (tx) => {
      const [insertRes] = await tx.insert(mediaAssets).values({
        publicId: uploaded.publicId,
        kind: uploaded.kind,
        status: initialStatus,
        originalFilename: uploaded.originalFilename,
        mimeType: uploaded.mimeType,
        extension: uploaded.extension,
        byteSize: uploaded.byteSize,
        width: uploaded.width,
        height: uploaded.height,
        originalRelPath: uploaded.originalRelPath,
        uploadedBy: session.user.id,
      });

      const assetId = Number(insertRes.insertId);
      let nextJobId: number | null = null;

      if (uploaded.kind === "video") {
        nextJobId = await enqueueVideoProcessingJob(
          tx,
          assetId,
          config.maxVideoClipSeconds,
        );
      }

      const [row] = await tx
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .limit(1);

      return { created: row ?? null, jobId: nextJobId };
    });

    // DB committed successfully — do not remove the persisted file on subsequent logic.
    uploadedRelPath = null;

    if (uploaded.kind === "video") {
      triggerInProcessMediaWorker();
    }

    return apiJson(
      {
        asset: created ? serializeAdminMediaAsset(created) : null,
        jobId,
      },
      201,
    );
  } catch (err) {
    if (uploadedRelPath) {
      await safeDeleteStoredFile(uploadedRelPath);
    }
    return handleApiError(
      "api/admin/media/upload",
      err,
      "Upload failed due to an unexpected server error.",
    );
  }
}

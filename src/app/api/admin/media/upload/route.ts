import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, mediaAssets } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  streamMultipartUploadToDisk,
  UploadError,
} from "@/server/media/streamUpload";
import {
  enqueueVideoProcessingJob,
  triggerInProcessMediaWorker,
} from "@/server/media/videoWorker";

export async function POST(request: Request) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const config = await getCmsRuntimeConfig(db);

    const uploaded = await streamMultipartUploadToDisk(request, {
      maxUploadBytes: config.maxUploadBytes,
    });

    const initialStatus = uploaded.kind === "image" ? "ready" : "uploaded";

    const [insertRes] = await db.insert(mediaAssets).values({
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
    let jobId: number | null = null;

    if (uploaded.kind === "video") {
      jobId = await enqueueVideoProcessingJob(
        db,
        assetId,
        config.maxVideoClipSeconds,
      );
      triggerInProcessMediaWorker();
    }

    const [created] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    return NextResponse.json(
      {
        asset: created,
        jobId,
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof UploadError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[api/admin/media/upload] POST error:", err);
    return NextResponse.json(
      { error: "Upload failed due to an unexpected server error." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

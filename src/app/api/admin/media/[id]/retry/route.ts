import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, mediaAssets } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  enqueueVideoProcessingJob,
  triggerInProcessMediaWorker,
} from "@/server/media/videoWorker";

export async function POST(
  _request: Request,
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

  const db = getDb();
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, assetId))
    .limit(1);

  if (!asset) {
    return NextResponse.json(
      { error: "Media asset not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (asset.kind !== "video") {
    return NextResponse.json(
      { error: "Only video assets can be queued for FFmpeg processing." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const config = await getCmsRuntimeConfig(db);

  await db
    .update(mediaAssets)
    .set({ status: "uploaded", errorMessage: null })
    .where(eq(mediaAssets.id, assetId));

  const jobId = await enqueueVideoProcessingJob(
    db,
    assetId,
    config.maxVideoClipSeconds,
  );
  triggerInProcessMediaWorker();

  return NextResponse.json(
    { ok: true, jobId },
    { headers: { "Cache-Control": "no-store" } },
  );
}

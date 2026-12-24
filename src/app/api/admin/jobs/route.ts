import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb, mediaAssets, mediaProcessingJobs } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";

export async function GET() {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [jobs, config] = await Promise.all([
      db
        .select({
          id: mediaProcessingJobs.id,
          assetId: mediaProcessingJobs.assetId,
          jobType: mediaProcessingJobs.jobType,
          status: mediaProcessingJobs.status,
          progress: mediaProcessingJobs.progress,
          maxClipSeconds: mediaProcessingJobs.maxClipSeconds,
          attempts: mediaProcessingJobs.attempts,
          maxAttempts: mediaProcessingJobs.maxAttempts,
          workerId: mediaProcessingJobs.workerId,
          startedAt: mediaProcessingJobs.startedAt,
          completedAt: mediaProcessingJobs.completedAt,
          errorMessage: mediaProcessingJobs.errorMessage,
          metadataJson: mediaProcessingJobs.metadataJson,
          createdAt: mediaProcessingJobs.createdAt,
          originalFilename: mediaAssets.originalFilename,
          byteSize: mediaAssets.byteSize,
          processedByteSize: mediaAssets.processedByteSize,
          originalDurationSec: mediaAssets.originalDurationSec,
          processedDurationSec: mediaAssets.processedDurationSec,
          posterRelPath: mediaAssets.posterRelPath,
        })
        .from(mediaProcessingJobs)
        .innerJoin(
          mediaAssets,
          eq(mediaProcessingJobs.assetId, mediaAssets.id),
        )
        .orderBy(desc(mediaProcessingJobs.createdAt), desc(mediaProcessingJobs.id))
        .limit(50),
      getCmsRuntimeConfig(db),
    ]);

    return NextResponse.json(
      {
        jobs,
        config: {
          maxUploadMb: config.maxUploadMb,
          maxVideoClipSeconds: config.maxVideoClipSeconds,
          storageRoot: config.storageRoot,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/jobs] GET error:", err);
    return NextResponse.json(
      { error: "Failed to load processing jobs." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

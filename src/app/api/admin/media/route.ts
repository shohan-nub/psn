import { NextResponse } from "next/server";
import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import {
  getDb,
  mediaAssets,
  mediaProcessingJobs,
  mediaSlots,
  type MediaKind,
  type MediaStatus,
} from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";

export async function GET(request: Request) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() ?? "";
  const kindParam = url.searchParams.get("kind")?.trim() ?? "";
  const statusParam = url.searchParams.get("status")?.trim() ?? "";

  const conditions = [];

  if (query) {
    conditions.push(like(mediaAssets.originalFilename, `%${query}%`));
  }

  if (kindParam === "image" || kindParam === "video") {
    conditions.push(eq(mediaAssets.kind, kindParam as MediaKind));
  }

  if (
    statusParam === "uploaded" ||
    statusParam === "processing" ||
    statusParam === "ready" ||
    statusParam === "failed"
  ) {
    conditions.push(eq(mediaAssets.status, statusParam as MediaStatus));
  }

  try {
    const db = getDb();
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [assets, runtimeConfig] = await Promise.all([
      db
        .select()
        .from(mediaAssets)
        .where(whereClause)
        .orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id))
        .limit(200),
      getCmsRuntimeConfig(db),
    ]);

    const assetIds = assets.map((a) => a.id);

    const slotCountMap = new Map<number, number>();
    const latestJobMap = new Map<
      number,
      {
        id: number;
        status: MediaStatus;
        progress: number;
        errorMessage: string | null;
        maxClipSeconds: number;
      }
    >();

    if (assetIds.length > 0) {
      const [slotCounts, jobs] = await Promise.all([
        db
          .select({
            assetId: mediaSlots.assetId,
            count: sql<number>`COUNT(*)`,
          })
          .from(mediaSlots)
          .where(inArray(mediaSlots.assetId, assetIds))
          .groupBy(mediaSlots.assetId),
        db
          .select({
            id: mediaProcessingJobs.id,
            assetId: mediaProcessingJobs.assetId,
            status: mediaProcessingJobs.status,
            progress: mediaProcessingJobs.progress,
            errorMessage: mediaProcessingJobs.errorMessage,
            maxClipSeconds: mediaProcessingJobs.maxClipSeconds,
          })
          .from(mediaProcessingJobs)
          .where(inArray(mediaProcessingJobs.assetId, assetIds))
          .orderBy(desc(mediaProcessingJobs.id)),
      ]);

      for (const row of slotCounts) {
        if (row.assetId != null) {
          slotCountMap.set(row.assetId, Number(row.count));
        }
      }

      for (const job of jobs) {
        if (!latestJobMap.has(job.assetId)) {
          latestJobMap.set(job.assetId, {
            id: job.id,
            status: job.status,
            progress: job.progress,
            errorMessage: job.errorMessage,
            maxClipSeconds: job.maxClipSeconds,
          });
        }
      }
    }

    const enriched = assets.map((asset) => {
      const latestJob = latestJobMap.get(asset.id) ?? null;
      return {
        ...asset,
        assignedSlotCount: slotCountMap.get(asset.id) ?? 0,
        processingProgress:
          asset.status === "ready"
            ? 100
            : latestJob?.progress ?? (asset.status === "uploaded" ? 0 : 10),
        latestJob,
      };
    });

    return NextResponse.json(
      {
        items: enriched,
        config: {
          maxUploadMb: runtimeConfig.maxUploadMb,
          maxVideoClipSeconds: runtimeConfig.maxVideoClipSeconds,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/media] GET error:", err);
    return NextResponse.json(
      { error: "Failed to load media library." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

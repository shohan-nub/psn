import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import {
  getDb,
  mediaAssets,
  mediaProcessingJobs,
  mediaSlots,
  type MediaKind,
  type MediaStatus,
} from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  apiJson,
  buildPaginationMeta,
  escapeLikePattern,
  handleApiError,
  parsePaginationParams,
  requireAuthorizedAdmin,
  serializeAdminMediaAsset,
} from "@/server/http/api";

export async function GET(request: Request) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim().slice(0, 120) ?? "";
  const kindParam = url.searchParams.get("kind")?.trim() ?? "";
  const statusParam = url.searchParams.get("status")?.trim() ?? "";
  const pagination = parsePaginationParams(url, {
    defaultLimit: 200,
    maxLimit: 500,
  });

  const conditions = [];

  if (query) {
    conditions.push(
      like(mediaAssets.originalFilename, `%${escapeLikePattern(query)}%`),
    );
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

    const [assets, countRows, runtimeConfig] = await Promise.all([
      db
        .select()
        .from(mediaAssets)
        .where(whereClause)
        .orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id))
        .limit(pagination.limit)
        .offset(pagination.offset),
      db
        .select({ total: sql<number>`COUNT(*)` })
        .from(mediaAssets)
        .where(whereClause),
      getCmsRuntimeConfig(db),
    ]);

    const total = Number(countRows[0]?.total ?? 0);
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
        ...serializeAdminMediaAsset(asset),
        assignedSlotCount: slotCountMap.get(asset.id) ?? 0,
        processingProgress:
          asset.status === "ready"
            ? 100
            : (latestJob?.progress ?? (asset.status === "uploaded" ? 0 : 10)),
        latestJob,
      };
    });

    return apiJson({
      items: enriched,
      pagination: buildPaginationMeta({
        page: pagination.page,
        limit: pagination.limit,
        total,
      }),
      config: {
        maxUploadMb: runtimeConfig.maxUploadMb,
        maxVideoClipSeconds: runtimeConfig.maxVideoClipSeconds,
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/media",
      err,
      "Failed to load media library.",
    );
  }
}

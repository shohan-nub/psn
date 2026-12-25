import { desc, eq, sql } from "drizzle-orm";
import { getDb, mediaAssets, mediaProcessingJobs } from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  apiJson,
  buildPaginationMeta,
  handleApiError,
  parsePaginationParams,
  requireAuthorizedAdmin,
} from "@/server/http/api";

export async function GET(request: Request) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const pagination = parsePaginationParams(url, {
    defaultLimit: 50,
    maxLimit: 200,
  });

  try {
    const db = getDb();
    const [rows, countRows, config] = await Promise.all([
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
        .limit(pagination.limit)
        .offset(pagination.offset),
      db
        .select({ total: sql<number>`COUNT(*)` })
        .from(mediaProcessingJobs),
      getCmsRuntimeConfig(db),
    ]);

    const total = Number(countRows[0]?.total ?? 0);

    const jobs = rows.map(({ posterRelPath, ...rest }) => ({
      ...rest,
      hasPoster: Boolean(posterRelPath),
    }));

    return apiJson({
      jobs,
      pagination: buildPaginationMeta({
        page: pagination.page,
        limit: pagination.limit,
        total,
      }),
      config: {
        maxUploadMb: config.maxUploadMb,
        maxVideoClipSeconds: config.maxVideoClipSeconds,
        storageLabel: "Managed Local Volume (storage/media)",
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/jobs",
      err,
      "Failed to load processing jobs.",
    );
  }
}

import fs from "node:fs/promises";
import os from "node:os";
import { and, asc, eq, inArray, lt } from "drizzle-orm";
import { getDb, type AppDatabase, type DbOrTx } from "@/db/client";
import { mediaAssets, mediaProcessingJobs } from "@/db/schema";
import {
  probeVideoFile,
  sanitizeFfmpegError,
  transcodeVideoForWeb,
} from "./ffmpeg";
import {
  buildPosterRelPath,
  buildProcessedRelPath,
  cleanupStaleTempFiles,
  ensureStorageDirectories,
  resolveStoragePath,
} from "./storage";
import { revalidatePublicCms } from "../cms/revalidate";

const STALE_PROCESSING_MS = 10 * 60 * 1000; // 10 minutes before crashed job recovery

type WorkerGlobal = typeof globalThis & {
  __psnVideoWorkerRunning?: boolean;
  __psnVideoWorkerPending?: boolean;
  __psnLastRecoveryCheckAt?: number;
};

const globalWorker = globalThis as WorkerGlobal;

/**
 * Idempotently queues a video transcoding job for `assetId`.
 * Prevents duplicate concurrent jobs if an `uploaded` or `processing` job
 * already exists for the same asset.
 */
export async function enqueueVideoProcessingJob(
  db: DbOrTx,
  assetId: number,
  maxClipSeconds: number,
): Promise<number> {
  const [existingActive] = await db
    .select({ id: mediaProcessingJobs.id })
    .from(mediaProcessingJobs)
    .where(
      and(
        eq(mediaProcessingJobs.assetId, assetId),
        inArray(mediaProcessingJobs.status, ["uploaded", "processing"]),
      ),
    )
    .limit(1);

  if (existingActive) {
    return existingActive.id;
  }

  const [res] = await db.insert(mediaProcessingJobs).values({
    assetId,
    jobType: "video_transcode",
    status: "uploaded",
    progress: 0,
    maxClipSeconds,
    attempts: 0,
    maxAttempts: 3,
  });
  return Number(res.insertId);
}

/**
 * Recovers jobs left stuck in `processing` after a server crash or killed
 * worker process. Re-queues jobs that still have remaining attempts; marks
 * exhausted jobs and their assets as `failed`.
 */
export async function recoverStaleProcessingJobs(
  db: AppDatabase,
  staleMs = STALE_PROCESSING_MS,
): Promise<{ requeued: number; failed: number }> {
  const cutoff = new Date(Date.now() - staleMs);
  const staleJobs = await db
    .select({
      id: mediaProcessingJobs.id,
      assetId: mediaProcessingJobs.assetId,
      attempts: mediaProcessingJobs.attempts,
      maxAttempts: mediaProcessingJobs.maxAttempts,
    })
    .from(mediaProcessingJobs)
    .where(
      and(
        eq(mediaProcessingJobs.status, "processing"),
        lt(mediaProcessingJobs.startedAt, cutoff),
      ),
    )
    .limit(50);

  let requeued = 0;
  let failed = 0;

  for (const job of staleJobs) {
    if (job.attempts < job.maxAttempts) {
      await db.transaction(async (tx) => {
        const [res] = await tx
          .update(mediaProcessingJobs)
          .set({
            status: "uploaded",
            progress: 0,
            workerId: null,
            startedAt: null,
            errorMessage: "Recovered after interrupted worker execution.",
          })
          .where(
            and(
              eq(mediaProcessingJobs.id, job.id),
              eq(mediaProcessingJobs.status, "processing"),
            ),
          );
        if (res.affectedRows) {
          await tx
            .update(mediaAssets)
            .set({ status: "uploaded", errorMessage: null })
            .where(eq(mediaAssets.id, job.assetId));
          requeued += 1;
        }
      });
    } else {
      const msg =
        "Video processing was interrupted and exceeded maximum retry attempts.";
      await db.transaction(async (tx) => {
        const [res] = await tx
          .update(mediaProcessingJobs)
          .set({
            status: "failed",
            completedAt: new Date(),
            errorMessage: msg,
          })
          .where(
            and(
              eq(mediaProcessingJobs.id, job.id),
              eq(mediaProcessingJobs.status, "processing"),
            ),
          );
        if (res.affectedRows) {
          await tx
            .update(mediaAssets)
            .set({ status: "failed", errorMessage: msg })
            .where(eq(mediaAssets.id, job.assetId));
          failed += 1;
        }
      });
    }
  }

  return { requeued, failed };
}

async function unlinkIfExists(absPath: string): Promise<void> {
  try {
    await fs.unlink(absPath);
  } catch {
    // ignore ENOENT
  }
}

/**
 * Claims and processes the next queued (`uploaded`) video job in MariaDB.
 * Uses temporary output files + atomic rename so a failed transcode never
 * corrupts live files, and runs DB completion updates inside a transaction.
 */
export async function processNextMediaJob(
  db: AppDatabase,
  workerId = `worker-${os.hostname()}-${process.pid}`,
): Promise<boolean> {
  const nowTs = Date.now();
  if (
    !globalWorker.__psnLastRecoveryCheckAt ||
    nowTs - globalWorker.__psnLastRecoveryCheckAt > 60_000
  ) {
    globalWorker.__psnLastRecoveryCheckAt = nowTs;
    await recoverStaleProcessingJobs(db).catch((err) => {
      console.error("[media/videoWorker] Recovery check failed:", err);
    });
    await cleanupStaleTempFiles().catch(() => {});
  }

  const [candidate] = await db
    .select()
    .from(mediaProcessingJobs)
    .where(eq(mediaProcessingJobs.status, "uploaded"))
    .orderBy(asc(mediaProcessingJobs.createdAt), asc(mediaProcessingJobs.id))
    .limit(1);

  if (!candidate) {
    return false;
  }

  const now = new Date();
  const [claimResult] = await db
    .update(mediaProcessingJobs)
    .set({
      status: "processing",
      progress: 5,
      attempts: candidate.attempts + 1,
      workerId: workerId.slice(0, 96),
      startedAt: now,
      errorMessage: null,
    })
    .where(
      and(
        eq(mediaProcessingJobs.id, candidate.id),
        eq(mediaProcessingJobs.status, "uploaded"),
      ),
    );

  if (!claimResult.affectedRows) {
    // Another worker claimed this job concurrently.
    return true;
  }

  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, candidate.assetId))
    .limit(1);

  if (!asset) {
    await db
      .update(mediaProcessingJobs)
      .set({
        status: "failed",
        completedAt: new Date(),
        errorMessage: "Referenced media asset no longer exists.",
      })
      .where(eq(mediaProcessingJobs.id, candidate.id));
    return true;
  }

  await db
    .update(mediaAssets)
    .set({
      status: "processing",
      errorMessage: null,
    })
    .where(eq(mediaAssets.id, asset.id));

  await ensureStorageDirectories();

  const inputAbsPath = resolveStoragePath(asset.originalRelPath);
  const processedRelPath = buildProcessedRelPath(asset.publicId);
  const posterRelPath = buildPosterRelPath(asset.publicId);
  const outputAbsPath = resolveStoragePath(processedRelPath);
  const posterAbsPath = resolveStoragePath(posterRelPath);

  const tmpVideoAbsPath = resolveStoragePath(
    `tmp/${asset.publicId}-${candidate.id}.tmp.mp4`,
  );
  const tmpPosterAbsPath = resolveStoragePath(
    `tmp/${asset.publicId}-${candidate.id}.tmp.jpg`,
  );

  try {
    const originalProbe = await probeVideoFile(inputAbsPath);

    await db
      .update(mediaAssets)
      .set({
        originalDurationSec: originalProbe.durationSec,
        width: originalProbe.width,
        height: originalProbe.height,
        videoCodec: originalProbe.codec,
      })
      .where(eq(mediaAssets.id, asset.id));

    let lastDbProgressUpdate = 0;
    const { processedProbe } = await transcodeVideoForWeb({
      inputAbsPath,
      outputAbsPath: tmpVideoAbsPath,
      posterAbsPath: tmpPosterAbsPath,
      originalDurationSec: originalProbe.durationSec,
      maxClipSeconds: candidate.maxClipSeconds,
      onProgress: (percent) => {
        const ts = Date.now();
        if (ts - lastDbProgressUpdate < 500 && percent < 95) return;
        lastDbProgressUpdate = ts;
        void db
          .update(mediaProcessingJobs)
          .set({ progress: Math.min(99, Math.max(5, percent)) })
          .where(eq(mediaProcessingJobs.id, candidate.id))
          .catch(() => {});
      },
    });

    const processedStat = await fs.stat(tmpVideoAbsPath);
    if (processedStat.size <= 0) {
      throw new Error("Processed MP4 output file was empty.");
    }
    const posterStat = await fs.stat(tmpPosterAbsPath);
    if (posterStat.size <= 0) {
      throw new Error("Generated poster thumbnail file was empty.");
    }

    // Atomically move verified outputs into persistent folders.
    await fs.rename(tmpVideoAbsPath, outputAbsPath);
    await fs.rename(tmpPosterAbsPath, posterAbsPath);

    const metadataPayload = JSON.stringify({
      originalDurationSec: originalProbe.durationSec,
      processedDurationSec: processedProbe.durationSec,
      maxClipSeconds: candidate.maxClipSeconds,
      trimmed:
        originalProbe.durationSec != null &&
        originalProbe.durationSec > candidate.maxClipSeconds,
      width: processedProbe.width ?? originalProbe.width,
      height: processedProbe.height ?? originalProbe.height,
      codec: processedProbe.codec ?? "h264",
      processedByteSize: processedStat.size,
    });

    await db.transaction(async (tx) => {
      await tx
        .update(mediaAssets)
        .set({
          status: "ready",
          processedRelPath,
          posterRelPath,
          processedByteSize: processedStat.size,
          originalDurationSec: originalProbe.durationSec,
          processedDurationSec: processedProbe.durationSec,
          width: processedProbe.width ?? originalProbe.width,
          height: processedProbe.height ?? originalProbe.height,
          videoCodec: processedProbe.codec ?? "h264",
          errorMessage: null,
        })
        .where(eq(mediaAssets.id, asset.id));

      await tx
        .update(mediaProcessingJobs)
        .set({
          status: "ready",
          progress: 100,
          completedAt: new Date(),
          errorMessage: null,
          metadataJson: metadataPayload,
        })
        .where(eq(mediaProcessingJobs.id, candidate.id));
    });

    await revalidatePublicCms();
  } catch (err) {
    const rawMsg =
      err instanceof Error ? err.message : "Unknown FFmpeg processing error";
    const safeMsg = sanitizeFfmpegError(rawMsg) || "Video processing failed.";

    await Promise.all([
      unlinkIfExists(tmpVideoAbsPath),
      unlinkIfExists(tmpPosterAbsPath),
    ]);

    const nextAttempt = candidate.attempts + 1;
    const isTransientTimeout =
      rawMsg.includes("timed out") && nextAttempt < candidate.maxAttempts;

    await db.transaction(async (tx) => {
      if (isTransientTimeout) {
        await tx
          .update(mediaAssets)
          .set({
            status: "uploaded",
            errorMessage: safeMsg,
          })
          .where(eq(mediaAssets.id, asset.id));

        await tx
          .update(mediaProcessingJobs)
          .set({
            status: "uploaded",
            progress: 0,
            workerId: null,
            startedAt: null,
            errorMessage: safeMsg,
          })
          .where(eq(mediaProcessingJobs.id, candidate.id));
      } else {
        await tx
          .update(mediaAssets)
          .set({
            status: "failed",
            errorMessage: safeMsg,
          })
          .where(eq(mediaAssets.id, asset.id));

        await tx
          .update(mediaProcessingJobs)
          .set({
            status: "failed",
            completedAt: new Date(),
            errorMessage: safeMsg,
          })
          .where(eq(mediaProcessingJobs.id, candidate.id));
      }
    });
  }

  return true;
}

/**
 * Triggers non-blocking background draining of queued video processing jobs
 * inside the Node.js server process. Safe against concurrent overlaps and
 * re-checks if new jobs arrived right as a pass was completing.
 */
export function triggerInProcessMediaWorker(): void {
  if (globalWorker.__psnVideoWorkerRunning) {
    globalWorker.__psnVideoWorkerPending = true;
    return;
  }

  globalWorker.__psnVideoWorkerRunning = true;
  globalWorker.__psnVideoWorkerPending = false;

  void (async () => {
    try {
      const db = getDb();
      do {
        globalWorker.__psnVideoWorkerPending = false;
        while (await processNextMediaJob(db)) {
          // continue draining queued jobs sequentially
        }
      } while (globalWorker.__psnVideoWorkerPending);
    } catch (err) {
      console.error("[media/videoWorker] Unhandled worker loop error:", err);
    } finally {
      globalWorker.__psnVideoWorkerRunning = false;
    }
  })();
}

import fs from "node:fs/promises";
import os from "node:os";
import { and, asc, eq } from "drizzle-orm";
import { getDb, type AppDatabase } from "@/db/client";
import { mediaAssets, mediaProcessingJobs } from "@/db/schema";
import {
  probeVideoFile,
  transcodeVideoForWeb,
} from "./ffmpeg";
import {
  buildPosterRelPath,
  buildProcessedRelPath,
  ensureStorageDirectories,
  resolveStoragePath,
  safeDeleteStoredFile,
} from "./storage";
import { revalidatePublicCms } from "../cms/revalidate";

type WorkerGlobal = typeof globalThis & {
  __psnVideoWorkerRunning?: boolean;
};

const globalWorker = globalThis as WorkerGlobal;

export async function enqueueVideoProcessingJob(
  db: AppDatabase,
  assetId: number,
  maxClipSeconds: number,
): Promise<number> {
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
 * Claims and processes the next queued (`uploaded`) video job in MariaDB.
 * Designed so the exact same function can run either in-process after upload
 * or inside a standalone background worker (`npm run worker:media`).
 */
export async function processNextMediaJob(
  db: AppDatabase,
  workerId = `worker-${os.hostname()}-${process.pid}`,
): Promise<boolean> {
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
      workerId,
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
      outputAbsPath,
      posterAbsPath,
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

    const processedStat = await fs.stat(outputAbsPath);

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

    await db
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

    await db
      .update(mediaProcessingJobs)
      .set({
        status: "ready",
        progress: 100,
        completedAt: new Date(),
        errorMessage: null,
        metadataJson: metadataPayload,
      })
      .where(eq(mediaProcessingJobs.id, candidate.id));

    await revalidatePublicCms();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unknown FFmpeg processing error";

    await safeDeleteStoredFile(processedRelPath);
    await safeDeleteStoredFile(posterRelPath);

    await db
      .update(mediaAssets)
      .set({
        status: "failed",
        errorMessage: message.slice(0, 2000),
      })
      .where(eq(mediaAssets.id, asset.id));

    await db
      .update(mediaProcessingJobs)
      .set({
        status: "failed",
        completedAt: new Date(),
        errorMessage: message.slice(0, 2000),
      })
      .where(eq(mediaProcessingJobs.id, candidate.id));
  }

  return true;
}

/**
 * Triggers non-blocking background draining of queued video processing jobs
 * inside the Node.js server process. Safe against concurrent overlaps.
 */
export function triggerInProcessMediaWorker(): void {
  if (globalWorker.__psnVideoWorkerRunning) {
    return;
  }

  globalWorker.__psnVideoWorkerRunning = true;

  void (async () => {
    try {
      const db = getDb();
      while (await processNextMediaJob(db)) {
        // continue draining queued jobs sequentially
      }
    } catch (err) {
      console.error("[media/videoWorker] Unhandled worker loop error:", err);
    } finally {
      globalWorker.__psnVideoWorkerRunning = false;
    }
  })();
}

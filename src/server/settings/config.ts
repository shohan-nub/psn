import { eq } from "drizzle-orm";
import path from "node:path";
import type { AppDatabase } from "@/db/client";
import { adminSettings } from "@/db/schema";

export const DEFAULT_MEDIA_STORAGE_ROOT = "E:/vid/vid/storage/media";
export const DEFAULT_MAX_UPLOAD_MB = 500;
export const DEFAULT_MAX_VIDEO_CLIP_SECONDS = 10;

export const ACCEPTED_IMAGE_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "webp",
  "avif",
] as const;

export const ACCEPTED_VIDEO_EXTENSIONS = ["mp4", "mov", "webm"] as const;

export const ACCEPTED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const ACCEPTED_VIDEO_MIME_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;

export interface CmsRuntimeConfig {
  storageRoot: string;
  maxUploadMb: number;
  maxUploadBytes: number;
  maxVideoClipSeconds: number;
  acceptedImageExtensions: readonly string[];
  acceptedVideoExtensions: readonly string[];
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function getMediaStorageRoot(): string {
  const configured = process.env.MEDIA_STORAGE_ROOT?.trim();
  return path.resolve(
    /*turbopackIgnore: true*/ configured || DEFAULT_MEDIA_STORAGE_ROOT,
  );
}

export async function getCmsRuntimeConfig(
  db: AppDatabase,
): Promise<CmsRuntimeConfig> {
  const rows = await db
    .select({
      key: adminSettings.key,
      value: adminSettings.value,
    })
    .from(adminSettings);

  const map = new Map(rows.map((row) => [row.key, row.value]));

  const envMaxUpload = parsePositiveInt(
    process.env.MAX_UPLOAD_MB,
    DEFAULT_MAX_UPLOAD_MB,
    10,
    2048,
  );
  const envMaxClip = parsePositiveInt(
    process.env.MAX_VIDEO_CLIP_SECONDS,
    DEFAULT_MAX_VIDEO_CLIP_SECONDS,
    3,
    60,
  );

  const maxUploadMb = parsePositiveInt(
    map.get("max_upload_mb"),
    envMaxUpload,
    10,
    2048,
  );
  const maxVideoClipSeconds = parsePositiveInt(
    map.get("max_video_clip_seconds"),
    envMaxClip,
    3,
    60,
  );

  return {
    storageRoot: getMediaStorageRoot(),
    maxUploadMb,
    maxUploadBytes: maxUploadMb * 1024 * 1024,
    maxVideoClipSeconds,
    acceptedImageExtensions: ACCEPTED_IMAGE_EXTENSIONS,
    acceptedVideoExtensions: ACCEPTED_VIDEO_EXTENSIONS,
  };
}

export async function upsertCmsSetting(
  db: AppDatabase,
  key: "max_upload_mb" | "max_video_clip_seconds",
  value: string,
  userId: number,
): Promise<void> {
  const [existing] = await db
    .select({ key: adminSettings.key })
    .from(adminSettings)
    .where(eq(adminSettings.key, key))
    .limit(1);

  if (existing) {
    await db
      .update(adminSettings)
      .set({ value, updatedBy: userId })
      .where(eq(adminSettings.key, key));
  } else {
    await db.insert(adminSettings).values({
      key,
      value,
      updatedBy: userId,
    });
  }
}

import "server-only";
import fs from "node:fs";
import { cacheLife, cacheTag } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots } from "@/db";
import { resolveStoragePath } from "@/server/media/storage";
import type { PublicCmsMediaMap } from "@/lib/cms-media";
import { CMS_MEDIA_CACHE_TAG } from "./revalidate";

function fileExistsSafe(relPath: string | null | undefined): boolean {
  if (!relPath) return false;
  try {
    return fs.existsSync(resolveStoragePath(relPath));
  } catch {
    return false;
  }
}

/**
 * Loads all currently published (assigned) website media slots from MariaDB
 * using Next.js 16 `use cache` + tag invalidation (`cms-media`).
 *
 * - Immediately invalidated via `revalidatePublicCms()` whenever an admin saves,
 *   replaces, removes, or restores a media slot (zero rebuild or restart needed).
 * - Automatically falls back cleanly (`{}`) if the database is unreachable or a
 *   file is missing on disk so the public website never renders broken media.
 */
export async function getPublicCmsMediaMap(): Promise<PublicCmsMediaMap> {
  "use cache";
  cacheTag(CMS_MEDIA_CACHE_TAG);
  cacheLife({
    stale: 30,
    revalidate: 60,
    expire: 3600,
  });

  try {
    const db = getDb();
    const rows = await db
      .select({
        sectionKey: mediaSlots.sectionKey,
        slotKey: mediaSlots.slotKey,
        assetId: mediaSlots.assetId,
        defaultAssetId: mediaSlots.defaultAssetId,
        defaultStaticPath: mediaSlots.defaultStaticPath,
        publicId: mediaAssets.publicId,
        kind: mediaAssets.kind,
        status: mediaAssets.status,
        originalFilename: mediaAssets.originalFilename,
        width: mediaAssets.width,
        height: mediaAssets.height,
        originalRelPath: mediaAssets.originalRelPath,
        processedRelPath: mediaAssets.processedRelPath,
        posterRelPath: mediaAssets.posterRelPath,
      })
      .from(mediaSlots)
      .leftJoin(mediaAssets, eq(mediaSlots.assetId, mediaAssets.id))
      .orderBy(asc(mediaSlots.sectionOrder), asc(mediaSlots.slotOrder));

    const map: PublicCmsMediaMap = {};

    for (const row of rows) {
      if (
        !row.assetId ||
        !row.publicId ||
        !row.kind ||
        row.status !== "ready"
      ) {
        continue;
      }

      const hasProcessed =
        row.kind === "video" && fileExistsSafe(row.processedRelPath);
      const hasOriginal = fileExistsSafe(row.originalRelPath);
      if (!hasProcessed && !hasOriginal) {
        // Missing file on disk: let the public section gracefully fall back.
        continue;
      }

      const hasPoster =
        row.kind === "video" && fileExistsSafe(row.posterRelPath);

      const src =
        row.kind === "video"
          ? `/api/media/${row.publicId}?variant=${hasProcessed ? "processed" : "original"}`
          : `/api/media/${row.publicId}?variant=original`;

      const poster = hasPoster
        ? `/api/media/${row.publicId}?variant=poster`
        : null;

      map[`${row.sectionKey}.${row.slotKey}`] = {
        sectionKey: row.sectionKey,
        slotKey: row.slotKey,
        kind: row.kind,
        src,
        poster,
        fallbackSrc: row.defaultStaticPath ?? null,
        width: row.width ?? null,
        height: row.height ?? null,
        filename: row.originalFilename ?? null,
        isDefault:
          row.defaultAssetId != null && row.assetId === row.defaultAssetId,
      };
    }

    return map;
  } catch (err) {
    console.error("[cms/publicMedia] Falling back to static assets:", err);
    return {};
  }
}

import { config as loadEnv } from "dotenv";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import { imageSizeFromFile } from "image-size/fromFile";
import { closeDatabasePool, getDb } from "../src/db/client";
import { mediaAssets, mediaSlots } from "../src/db/schema";
import { portfolioItems } from "../src/data/portfolio";
import {
  SECTION_SLOT_DEFINITIONS,
  syncDefaultMediaSlots,
} from "../src/server/sections/registry";
import {
  buildOriginalRelPath,
  ensureStorageDirectories,
  resolveStoragePath,
} from "../src/server/media/storage";
import { getCmsRuntimeConfig } from "../src/server/settings/config";
import {
  enqueueVideoProcessingJob,
  processNextMediaJob,
} from "../src/server/media/videoWorker";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

const PROJECT_ROOT = path.resolve(process.cwd());

interface ImportCandidate {
  sourceOriginKey: string;
  filename: string;
  kind: "image" | "video";
  extension: string;
  mimeType: string;
  localFilePath?: string;
  remoteUrl?: string;
}

function buildImportCatalog(): ImportCandidate[] {
  const catalog = new Map<string, ImportCandidate>();

  // 1. Local studio files in public/
  catalog.set("local:brand/psn-studio-logo.png", {
    sourceOriginKey: "local:brand/psn-studio-logo.png",
    filename: "psn-studio-logo.png",
    kind: "image",
    extension: "png",
    mimeType: "image/png",
    localFilePath: path.join(PROJECT_ROOT, "public/brand/psn-studio-logo.png"),
  });

  catalog.set("local:videos/uivitali_pindown_16x9.mp4", {
    sourceOriginKey: "local:videos/uivitali_pindown_16x9.mp4",
    filename: "uivitali_pindown_16x9.mp4",
    kind: "video",
    extension: "mp4",
    mimeType: "video/mp4",
    localFilePath: path.join(
      PROJECT_ROOT,
      "public/videos/uivitali_pindown_16x9.mp4",
    ),
  });

  catalog.set("local:images/hero-botanical.jpg", {
    sourceOriginKey: "local:images/hero-botanical.jpg",
    filename: "hero-botanical.jpg",
    kind: "image",
    extension: "jpg",
    mimeType: "image/jpeg",
    localFilePath: path.join(PROJECT_ROOT, "public/images/hero-botanical.jpg"),
  });

  catalog.set("local:images/hero-botanical-portrait.jpg", {
    sourceOriginKey: "local:images/hero-botanical-portrait.jpg",
    filename: "hero-botanical-portrait.jpg",
    kind: "image",
    extension: "jpg",
    mimeType: "image/jpeg",
    localFilePath: path.join(
      PROJECT_ROOT,
      "public/images/hero-botanical-portrait.jpg",
    ),
  });

  // 2. All 18 Selected Work gallery photos from src/data/portfolio.ts
  for (const item of portfolioItems) {
    const match = /images\.unsplash\.com\/([^?]+)/.exec(item.image);
    if (!match) continue;
    const photoId = match[1];
    const originKey = `unsplash:${photoId}`;
    if (catalog.has(originKey)) continue;

    const slug = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    catalog.set(originKey, {
      sourceOriginKey: originKey,
      filename: `${item.id}-${slug}.jpg`,
      kind: "image",
      extension: "jpg",
      mimeType: "image/jpeg",
      remoteUrl: item.image,
    });
  }

  // 3. Unique Spatial Gallery photos from src/components/spatial-gallery.tsx
  const spatialExtras: Array<{ id: string; slug: string }> = [
    { id: "photo-1517694712202-14dd9538aa97", slug: "spatial-studio-desk" },
    { id: "photo-1460925895917-afdab827c52f", slug: "spatial-analytics-screen" },
    { id: "photo-1505761671935-60b3a7427bad", slug: "spatial-bridge-fog" },
  ];

  for (const extra of spatialExtras) {
    const originKey = `unsplash:${extra.id}`;
    if (catalog.has(originKey)) continue;
    catalog.set(originKey, {
      sourceOriginKey: originKey,
      filename: `${extra.slug}.jpg`,
      kind: "image",
      extension: "jpg",
      mimeType: "image/jpeg",
      remoteUrl: `https://images.unsplash.com/${extra.id}?w=960&q=82&auto=format&fit=crop`,
    });
  }

  return Array.from(catalog.values());
}

async function copyOrDownloadToStorage(
  candidate: ImportCandidate,
  destAbsPath: string,
): Promise<{ byteSize: number; mimeType: string; extension: string }> {
  if (candidate.localFilePath) {
    await fsp.copyFile(candidate.localFilePath, destAbsPath);
    const stat = await fsp.stat(destAbsPath);
    return {
      byteSize: stat.size,
      mimeType: candidate.mimeType,
      extension: candidate.extension,
    };
  }

  if (!candidate.remoteUrl) {
    throw new Error(`Candidate ${candidate.sourceOriginKey} has no source.`);
  }

  const res = await fetch(candidate.remoteUrl, {
    headers: {
      Accept: "image/jpeg,image/png,image/webp,*/*",
      "User-Agent": "PSN-Studio-CMS-Importer/1.0",
    },
  });

  if (!res.ok) {
    throw new Error(
      `Failed downloading ${candidate.remoteUrl} (HTTP ${res.status})`,
    );
  }

  const arrayBuf = await res.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  if (buf.length === 0) {
    throw new Error(`Empty response from ${candidate.remoteUrl}`);
  }

  await fsp.writeFile(destAbsPath, buf);

  const headerMime = (res.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  let mimeType = candidate.mimeType;
  let extension = candidate.extension;
  if (headerMime === "image/png") {
    mimeType = "image/png";
    extension = "png";
  } else if (headerMime === "image/webp") {
    mimeType = "image/webp";
    extension = "webp";
  } else if (headerMime === "image/avif") {
    mimeType = "image/avif";
    extension = "avif";
  } else if (headerMime === "image/jpeg") {
    mimeType = "image/jpeg";
    extension = "jpg";
  }

  return { byteSize: buf.length, mimeType, extension };
}

async function ensureImportedAsset(
  candidate: ImportCandidate,
  maxClipSeconds: number,
): Promise<{ id: number; created: boolean; posterRelPath: string | null }> {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.sourceOriginKey, candidate.sourceOriginKey))
    .limit(1);

  if (existing) {
    const absOriginal = resolveStoragePath(existing.originalRelPath);
    if (fs.existsSync(absOriginal)) {
      // If a video was previously imported but not yet processed, complete it now.
      if (existing.kind === "video" && existing.status !== "ready") {
        await enqueueVideoProcessingJob(db, existing.id, maxClipSeconds);
        await processNextMediaJob(db, "cms-importer");
        const [refreshed] = await db
          .select()
          .from(mediaAssets)
          .where(eq(mediaAssets.id, existing.id))
          .limit(1);
        return {
          id: existing.id,
          created: false,
          posterRelPath: refreshed?.posterRelPath ?? null,
        };
      }
      return {
        id: existing.id,
        created: false,
        posterRelPath: existing.posterRelPath,
      };
    }

    // Re-materialize missing file back to existing path cleanly
    await copyOrDownloadToStorage(candidate, absOriginal);
    return {
      id: existing.id,
      created: false,
      posterRelPath: existing.posterRelPath,
    };
  }

  const publicId = crypto.randomUUID();
  const tempRelPath = `tmp/import-${publicId}.part`;
  const tempAbsPath = resolveStoragePath(tempRelPath);

  try {
    const transferred = await copyOrDownloadToStorage(candidate, tempAbsPath);
    const originalRelPath = buildOriginalRelPath(
      publicId,
      transferred.extension,
    );
    const finalAbsPath = resolveStoragePath(originalRelPath);
    await fsp.rename(tempAbsPath, finalAbsPath);

    let width: number | null = null;
    let height: number | null = null;
    if (candidate.kind === "image") {
      try {
        const dims = await imageSizeFromFile(finalAbsPath);
        width = dims.width ?? null;
        height = dims.height ?? null;
      } catch {
        // non-fatal
      }
    }

    const [insertRes] = await db.insert(mediaAssets).values({
      publicId,
      sourceOriginKey: candidate.sourceOriginKey,
      kind: candidate.kind,
      status: candidate.kind === "image" ? "ready" : "uploaded",
      originalFilename: candidate.filename,
      mimeType: transferred.mimeType,
      extension: transferred.extension,
      byteSize: transferred.byteSize,
      width,
      height,
      originalRelPath,
    });

    const assetId = Number(insertRes.insertId);
    let posterRelPath: string | null = null;

    if (candidate.kind === "video") {
      await enqueueVideoProcessingJob(db, assetId, maxClipSeconds);
      await processNextMediaJob(db, "cms-importer");
      const [processed] = await db
        .select({ posterRelPath: mediaAssets.posterRelPath })
        .from(mediaAssets)
        .where(eq(mediaAssets.id, assetId))
        .limit(1);
      posterRelPath = processed?.posterRelPath ?? null;
    }

    return { id: assetId, created: true, posterRelPath };
  } catch (err) {
    await fsp.unlink(tempAbsPath).catch(() => {});
    throw err;
  }
}

async function main() {
  const db = getDb();
  await ensureStorageDirectories();
  const config = await getCmsRuntimeConfig(db);

  // Step 1: Ensure all canonical media slots exist in MariaDB
  const syncedSlots = await syncDefaultMediaSlots(db);
  console.log(`Synced ${syncedSlots} canonical media slots in MariaDB.`);

  // Step 2: Import all discovered local + website assets idempotently
  const catalog = buildImportCatalog();
  const originToAssetId = new Map<string, number>();

  let newlyImported = 0;
  let alreadyPresent = 0;
  let mainVideoPosterRelPath: string | null = null;

  for (const item of catalog) {
    const res = await ensureImportedAsset(item, config.maxVideoClipSeconds);
    originToAssetId.set(item.sourceOriginKey, res.id);
    if (res.created) newlyImported += 1;
    else alreadyPresent += 1;

    if (item.sourceOriginKey === "local:videos/uivitali_pindown_16x9.mp4") {
      mainVideoPosterRelPath = res.posterRelPath;
    }
  }

  // Step 3: Register the generated main video poster as a first-class image asset in Media Library
  if (mainVideoPosterRelPath) {
    const posterAbsPath = resolveStoragePath(mainVideoPosterRelPath);
    if (fs.existsSync(posterAbsPath)) {
      const posterRes = await ensureImportedAsset(
        {
          sourceOriginKey: "local:posters/uivitali_pindown_poster.jpg",
          filename: "uivitali_pindown_poster.jpg",
          kind: "image",
          extension: "jpg",
          mimeType: "image/jpeg",
          localFilePath: posterAbsPath,
        },
        config.maxVideoClipSeconds,
      );
      originToAssetId.set(
        "local:posters/uivitali_pindown_poster.jpg",
        posterRes.id,
      );
      if (posterRes.created) newlyImported += 1;
      else alreadyPresent += 1;
    }
  }

  // Step 4: Set `default_asset_id` on every slot with a default origin key, and
  // auto-assign `asset_id` ONLY when currently unassigned (preserves user edits!).
  let slotsDefaultLinked = 0;
  let slotsAutoAssigned = 0;

  for (const def of SECTION_SLOT_DEFINITIONS) {
    if (!def.defaultSourceOriginKey) continue;
    const assetId = originToAssetId.get(def.defaultSourceOriginKey);
    if (!assetId) continue;

    const [slot] = await db
      .select({
        id: mediaSlots.id,
        assetId: mediaSlots.assetId,
        defaultAssetId: mediaSlots.defaultAssetId,
      })
      .from(mediaSlots)
      .where(
        and(
          eq(mediaSlots.sectionKey, def.sectionKey),
          eq(mediaSlots.slotKey, def.slotKey),
        ),
      )
      .limit(1);

    if (!slot) continue;

    const needsAssign = slot.assetId === null;
    if (slot.defaultAssetId !== assetId || needsAssign) {
      await db
        .update(mediaSlots)
        .set({
          defaultAssetId: assetId,
          ...(needsAssign ? { assetId } : {}),
        })
        .where(eq(mediaSlots.id, slot.id));
    }

    slotsDefaultLinked += 1;
    if (needsAssign) slotsAutoAssigned += 1;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        discoveredAssets: originToAssetId.size,
        newlyImported,
        alreadyPresent,
        totalSlots: syncedSlots,
        slotsDefaultLinked,
        slotsAutoAssigned,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((err) => {
    console.error("CMS media import failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabasePool();
  });

import fs from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import path from "node:path";
import type { MediaKind } from "@/db/schema";
import { getMediaStorageRoot } from "@/server/settings/config";

export const STORAGE_SUBDIRS = [
  "originals",
  "processed",
  "posters",
  "tmp",
] as const;

const IMAGE_EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

const VIDEO_EXT_TO_MIME: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
]);

export interface ValidatedUploadDescriptor {
  kind: MediaKind;
  extension: string;
  canonicalMimeType: string;
  sanitizedFilename: string;
}

export function sanitizeOriginalFilename(raw: string): string {
  const base = path.basename(raw || "untitled");
  const cleaned = base
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "untitled").slice(0, 240);
}

export function validateMediaUploadFile(
  rawFilename: string,
  rawMimeType: string,
): ValidatedUploadDescriptor | { error: string } {
  const sanitizedFilename = sanitizeOriginalFilename(rawFilename);
  const ext = path
    .extname(sanitizedFilename)
    .replace(/^\./, "")
    .toLowerCase();
  const mime = (rawMimeType || "").trim().toLowerCase();

  if (ext && ext in IMAGE_EXT_TO_MIME) {
    if (
      mime &&
      mime !== "application/octet-stream" &&
      !ALLOWED_IMAGE_MIMES.has(mime)
    ) {
      return {
        error: `MIME type "${mime}" does not match image extension ".${ext}".`,
      };
    }
    return {
      kind: "image",
      extension: ext,
      canonicalMimeType: IMAGE_EXT_TO_MIME[ext],
      sanitizedFilename,
    };
  }

  if (ext && ext in VIDEO_EXT_TO_MIME) {
    if (
      mime &&
      mime !== "application/octet-stream" &&
      !ALLOWED_VIDEO_MIMES.has(mime)
    ) {
      return {
        error: `MIME type "${mime}" does not match video extension ".${ext}".`,
      };
    }
    return {
      kind: "video",
      extension: ext,
      canonicalMimeType: VIDEO_EXT_TO_MIME[ext],
      sanitizedFilename,
    };
  }

  return {
    error: `Unsupported file format ".${ext || "unknown"}". Accepted images: JPG, JPEG, PNG, WebP, AVIF. Accepted videos: MP4, MOV, WebM.`,
  };
}

export async function ensureStorageDirectories(): Promise<string> {
  const root = getMediaStorageRoot();
  await fs.mkdir(root, { recursive: true });
  await Promise.all(
    STORAGE_SUBDIRS.map((dir) =>
      fs.mkdir(path.join(/*turbopackIgnore: true*/ root, dir), {
        recursive: true,
      }),
    ),
  );
  return root;
}

export function resolveStoragePath(relPath: string): string {
  const root = getMediaStorageRoot();
  const normalizedRel = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const resolved = path.resolve(root, normalizedRel);
  const normalizedRoot = path.resolve(root);

  const rootWithSep = normalizedRoot.endsWith(path.sep)
    ? normalizedRoot
    : `${normalizedRoot}${path.sep}`;

  if (
    resolved.toLowerCase() !== normalizedRoot.toLowerCase() &&
    !resolved.toLowerCase().startsWith(rootWithSep.toLowerCase())
  ) {
    throw new Error("Invalid media storage path.");
  }

  return resolved;
}

export async function safeDeleteStoredFile(
  relPath: string | null | undefined,
): Promise<void> {
  if (!relPath) return;
  try {
    const absPath = resolveStoragePath(relPath);
    await fs.unlink(absPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") {
      console.error(`[media/storage] Failed to unlink ${relPath}:`, err);
    }
  }
}

export function buildOriginalRelPath(publicId: string, ext: string): string {
  return `originals/${publicId}.${ext}`;
}

export function buildProcessedRelPath(publicId: string): string {
  return `processed/${publicId}.mp4`;
}

export function buildPosterRelPath(publicId: string): string {
  return `posters/${publicId}.jpg`;
}

export interface StorageHealth {
  ok: boolean;
  root: string;
}

export async function checkStorageHealth(): Promise<StorageHealth> {
  const root = getMediaStorageRoot();
  try {
    await fs.access(root, fsConstants.R_OK | fsConstants.W_OK);
    return { ok: true, root };
  } catch {
    try {
      await ensureStorageDirectories();
      await fs.access(root, fsConstants.R_OK | fsConstants.W_OK);
      return { ok: true, root };
    } catch {
      return { ok: false, root };
    }
  }
}

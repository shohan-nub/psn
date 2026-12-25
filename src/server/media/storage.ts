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

const ISO_BMFF_BOX_TYPES = new Set([
  "ftyp",
  "moov",
  "mdat",
  "wide",
  "free",
  "pnot",
  "skip",
]);

const AVIF_BRANDS = new Set(["avif", "avis", "mif1", "msf1"]);
const IMAGE_ONLY_ISOBMFF_BRANDS = new Set([
  "avif",
  "avis",
  "heic",
  "heix",
  "hevc",
  "hevx",
  "mif1",
  "msf1",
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
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^\.+/, "")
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

/**
 * Inspects actual leading magic bytes on disk to confirm the uploaded payload's
 * binary signature matches its declared image/video format (prevents spoofed
 * extensions or disguised executable/HTML uploads).
 */
export async function verifyFileMagicSignature(
  absPath: string,
  expectedKind: MediaKind,
  declaredExt: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let handle: fs.FileHandle | null = null;
  try {
    handle = await fs.open(absPath, "r");
    const buf = Buffer.alloc(32);
    const { bytesRead } = await handle.read(buf, 0, 32, 0);
    if (bytesRead < 12) {
      return {
        ok: false,
        error: "Uploaded file is too small or corrupted to be valid media.",
      };
    }

    const ext = declaredExt.toLowerCase();

    if (expectedKind === "image") {
      if (ext === "jpg" || ext === "jpeg") {
        if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
          return { ok: true };
        }
        return {
          ok: false,
          error: "File content does not match a valid JPEG image signature.",
        };
      }

      if (ext === "png") {
        if (
          buf[0] === 0x89 &&
          buf[1] === 0x50 &&
          buf[2] === 0x4e &&
          buf[3] === 0x47 &&
          buf[4] === 0x0d &&
          buf[5] === 0x0a &&
          buf[6] === 0x1a &&
          buf[7] === 0x0a
        ) {
          return { ok: true };
        }
        return {
          ok: false,
          error: "File content does not match a valid PNG image signature.",
        };
      }

      if (ext === "webp") {
        const riff = buf.toString("ascii", 0, 4);
        const webp = buf.toString("ascii", 8, 12);
        if (riff === "RIFF" && webp === "WEBP") {
          return { ok: true };
        }
        return {
          ok: false,
          error: "File content does not match a valid WebP image signature.",
        };
      }

      if (ext === "avif") {
        const box = buf.toString("ascii", 4, 8);
        const brandsSlice = buf.toString("ascii", 8, Math.min(bytesRead, 32));
        const hasAvifBrand = Array.from(AVIF_BRANDS).some((brand) =>
          brandsSlice.includes(brand),
        );
        if (box === "ftyp" && hasAvifBrand) {
          return { ok: true };
        }
        return {
          ok: false,
          error: "File content does not match a valid AVIF image signature.",
        };
      }

      return { ok: false, error: "Unsupported image format." };
    }

    // Video binary signature checks
    if (ext === "webm") {
      if (
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      ) {
        return { ok: true };
      }
      return {
        ok: false,
        error: "File content does not match a valid WebM video signature.",
      };
    }

    if (ext === "mp4" || ext === "mov") {
      const box = buf.toString("ascii", 4, 8);
      if (!ISO_BMFF_BOX_TYPES.has(box)) {
        return {
          ok: false,
          error: `File content does not match a valid ${ext.toUpperCase()} video container.`,
        };
      }
      if (box === "ftyp") {
        const majorBrand = buf.toString("ascii", 8, 12);
        if (IMAGE_ONLY_ISOBMFF_BRANDS.has(majorBrand)) {
          return {
            ok: false,
            error: "Image container cannot be uploaded with a video extension.",
          };
        }
      }
      return { ok: true };
    }

    return { ok: false, error: "Unsupported video format." };
  } catch {
    return {
      ok: false,
      error: "Unable to verify uploaded file signature.",
    };
  } finally {
    await handle?.close().catch(() => {});
  }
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
  if (!relPath || relPath.includes("\0")) {
    throw new Error("Invalid media storage path.");
  }

  const normalizedRel = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalizedRel.split("/");
  if (segments.some((seg) => seg === ".." || seg === ".")) {
    throw new Error("Path traversal segment rejected.");
  }

  const root = getMediaStorageRoot();
  const normalizedRoot = path.resolve(root);
  const resolved = path.resolve(normalizedRoot, normalizedRel);

  const rootWithSep = normalizedRoot.endsWith(path.sep)
    ? normalizedRoot
    : `${normalizedRoot}${path.sep}`;

  const compareResolved =
    process.platform === "win32" ? resolved.toLowerCase() : resolved;
  const compareRoot =
    process.platform === "win32"
      ? normalizedRoot.toLowerCase()
      : normalizedRoot;
  const compareRootWithSep =
    process.platform === "win32" ? rootWithSep.toLowerCase() : rootWithSep;

  if (
    compareResolved !== compareRoot &&
    !compareResolved.startsWith(compareRootWithSep)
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
      console.error(`[media/storage] Failed to unlink stored file:`, err);
    }
  }
}

/**
 * Removes orphaned `.part` and `.tmp.*` files from `storage/media/tmp` that are
 * older than `maxAgeMs` so interrupted uploads or crashes never accumulate junk.
 */
export async function cleanupStaleTempFiles(
  maxAgeMs = 30 * 60 * 1000,
): Promise<number> {
  let removed = 0;
  try {
    const tmpDir = resolveStoragePath("tmp");
    const entries = await fs.readdir(tmpDir, { withFileTypes: true });
    const cutoff = Date.now() - maxAgeMs;
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (
        !entry.name.endsWith(".part") &&
        !entry.name.includes(".tmp.")
      ) {
        continue;
      }
      const absPath = path.join(tmpDir, entry.name);
      try {
        const stat = await fs.stat(absPath);
        if (stat.mtimeMs < cutoff) {
          await fs.unlink(absPath);
          removed += 1;
        }
      } catch {
        // ignore races with concurrent uploads/workers
      }
    }
  } catch {
    // ignore if tmp directory does not exist yet
  }
  return removed;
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
  label: string;
}

export async function checkStorageHealth(): Promise<StorageHealth> {
  const root = getMediaStorageRoot();
  const label = "Managed Local Volume (storage/media)";
  try {
    await fs.access(root, fsConstants.R_OK | fsConstants.W_OK);
    return { ok: true, label };
  } catch {
    try {
      await ensureStorageDirectories();
      await fs.access(root, fsConstants.R_OK | fsConstants.W_OK);
      return { ok: true, label };
    } catch {
      return { ok: false, label };
    }
  }
}

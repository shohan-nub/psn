import fs from "node:fs";
import fsp from "node:fs/promises";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { getDb, mediaAssets } from "@/db";
import { resolveStoragePath } from "@/server/media/storage";
import {
  apiError,
  handleApiError,
  parseHttpByteRange,
  parsePositiveIntId,
  requireAuthorizedAdmin,
} from "@/server/http/api";

const ALLOWED_VARIANTS = new Set(["original", "processed", "poster"]);

function createAbortableFileStream(
  absPath: string,
  signal: AbortSignal,
  range?: { start: number; end: number },
): ReadableStream {
  const nodeStream = range
    ? fs.createReadStream(absPath, { start: range.start, end: range.end })
    : fs.createReadStream(absPath);

  const onAbort = () => {
    if (!nodeStream.destroyed) {
      nodeStream.destroy();
    }
  };
  if (signal.aborted) {
    onAbort();
  } else {
    signal.addEventListener("abort", onAbort, { once: true });
    nodeStream.once("close", () => signal.removeEventListener("abort", onAbort));
  }

  return Readable.toWeb(nodeStream) as unknown as ReadableStream;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const { id: rawId } = await context.params;
  const assetId = parsePositiveIntId(rawId);
  if (!assetId) {
    return apiError("Invalid asset id.", 400, { code: "INVALID_ID" });
  }

  const url = new URL(request.url);
  const variant = url.searchParams.get("variant") ?? "original";
  if (!ALLOWED_VARIANTS.has(variant)) {
    return apiError("Invalid media variant requested.", 400, {
      code: "INVALID_VARIANT",
    });
  }

  try {
    const db = getDb();
    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (!asset) {
      return apiError("Asset not found.", 404);
    }

    let relPath: string | null = null;
    let contentType = asset.mimeType;

    if (variant === "processed") {
      relPath = asset.processedRelPath;
      contentType = "video/mp4";
    } else if (variant === "poster") {
      relPath = asset.posterRelPath;
      contentType = "image/jpeg";
    } else {
      relPath = asset.originalRelPath;
    }

    if (!relPath) {
      return apiError(`Variant "${variant}" is not available yet.`, 404);
    }

    let absPath: string;
    let stat: fs.Stats;
    try {
      absPath = resolveStoragePath(relPath);
      stat = await fsp.stat(absPath);
    } catch {
      return apiError("Stored media file is missing on disk.", 404);
    }

    const fileSize = stat.size;
    const baseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    };

    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      const parsedRange = parseHttpByteRange(rangeHeader, fileSize);
      if (parsedRange.kind === "invalid") {
        return new Response(null, {
          status: 416,
          headers: {
            "Content-Range": `bytes */${fileSize}`,
            "Cache-Control": "private, no-store",
          },
        });
      }

      const { start, end } = parsedRange;
      const chunkSize = end - start + 1;
      const webStream = createAbortableFileStream(absPath, request.signal, {
        start,
        end,
      });

      return new Response(webStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Length": String(chunkSize),
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        },
      });
    }

    const webStream = createAbortableFileStream(absPath, request.signal);
    return new Response(webStream, {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(fileSize),
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/media/[id]/file",
      err,
      "Failed to stream media file.",
    );
  }
}

import fs from "node:fs";
import fsp from "node:fs/promises";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, mediaAssets, mediaSlots, testimonials } from "@/db";
import { resolveStoragePath } from "@/server/media/storage";
import { parseHttpByteRange } from "@/server/http/api";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_VARIANTS = new Set(["original", "processed", "poster"]);

function createAbortablePublicStream(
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

async function resolvePublishedAssetFile(
  publicId: string,
  requestedVariant: string | null,
) {
  if (!UUID_RE.test(publicId)) {
    return null;
  }
  if (requestedVariant && !ALLOWED_VARIANTS.has(requestedVariant)) {
    return null;
  }

  const db = getDb();

  // Only serve assets that are `status = 'ready'` AND actively published
  // through a website media slot (draft, processing, or failed assets are 404).
  let [row] = await db
    .select({
      id: mediaAssets.id,
      publicId: mediaAssets.publicId,
      kind: mediaAssets.kind,
      mimeType: mediaAssets.mimeType,
      originalRelPath: mediaAssets.originalRelPath,
      processedRelPath: mediaAssets.processedRelPath,
      posterRelPath: mediaAssets.posterRelPath,
    })
    .from(mediaAssets)
    .innerJoin(mediaSlots, eq(mediaSlots.assetId, mediaAssets.id))
    .where(
      and(
        eq(mediaAssets.publicId, publicId),
        eq(mediaAssets.status, "ready"),
      ),
    )
    .limit(1);

  // Or actively published as a published testimonial's profile photograph
  if (!row) {
    [row] = await db
      .select({
        id: mediaAssets.id,
        publicId: mediaAssets.publicId,
        kind: mediaAssets.kind,
        mimeType: mediaAssets.mimeType,
        originalRelPath: mediaAssets.originalRelPath,
        processedRelPath: mediaAssets.processedRelPath,
        posterRelPath: mediaAssets.posterRelPath,
      })
      .from(mediaAssets)
      .innerJoin(
        testimonials,
        and(
          eq(testimonials.profileMediaId, mediaAssets.id),
          eq(testimonials.isActive, true),
        ),
      )
      .where(
        and(
          eq(mediaAssets.publicId, publicId),
          eq(mediaAssets.kind, "image"),
          eq(mediaAssets.status, "ready"),
        ),
      )
      .limit(1);
  }

  if (!row) {
    return null;
  }

  let variant: "original" | "processed" | "poster";
  let relPath: string | null = null;
  let contentType = row.mimeType;

  if (requestedVariant === "poster") {
    variant = "poster";
    relPath = row.posterRelPath;
    contentType = "image/jpeg";
  } else if (row.kind === "video") {
    if (requestedVariant === "original") {
      variant = "original";
      relPath = row.originalRelPath;
    } else if (row.processedRelPath) {
      variant = "processed";
      relPath = row.processedRelPath;
      contentType = "video/mp4";
    } else {
      variant = "original";
      relPath = row.originalRelPath;
    }
  } else {
    variant = "original";
    relPath = row.originalRelPath;
  }

  if (!relPath) {
    return null;
  }

  try {
    const absPath = resolveStoragePath(relPath);
    const stat = await fsp.stat(absPath);
    const etag = `"${row.publicId}-${variant}-${Math.floor(stat.mtimeMs)}-${stat.size}"`;
    return { absPath, stat, contentType, etag };
  } catch {
    return null;
  }
}

export async function HEAD(
  request: Request,
  context: { params: Promise<{ publicId: string }> },
) {
  try {
    const { publicId } = await context.params;
    const variant = new URL(request.url).searchParams.get("variant");
    const resolved = await resolvePublishedAssetFile(publicId, variant);

    if (!resolved) {
      return new Response(null, { status: 404 });
    }

    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": resolved.contentType,
        "Content-Length": String(resolved.stat.size),
        "Accept-Ranges": "bytes",
        ETag: resolved.etag,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    console.error("[api/media/[publicId]] HEAD error:", err);
    return new Response(null, { status: 503 });
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ publicId: string }> },
) {
  try {
    const { publicId } = await context.params;
    const variant = new URL(request.url).searchParams.get("variant");
    const resolved = await resolvePublishedAssetFile(publicId, variant);

    if (!resolved) {
      return NextResponse.json(
        { error: "Not found", code: "NOT_FOUND" },
        { status: 404, headers: { "X-Content-Type-Options": "nosniff" } },
      );
    }

    const baseHeaders: Record<string, string> = {
      "Content-Type": resolved.contentType,
      "Accept-Ranges": "bytes",
      ETag: resolved.etag,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    };

    const ifNoneMatch = request.headers.get("if-none-match");
    if (ifNoneMatch && ifNoneMatch === resolved.etag) {
      return new Response(null, { status: 304, headers: baseHeaders });
    }

    const fileSize = resolved.stat.size;
    const rangeHeader = request.headers.get("range");

    if (rangeHeader) {
      const parsedRange = parseHttpByteRange(rangeHeader, fileSize);
      if (parsedRange.kind === "invalid") {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }

      const { start, end } = parsedRange;
      const chunkSize = end - start + 1;
      const webStream = createAbortablePublicStream(
        resolved.absPath,
        request.signal,
        { start, end },
      );

      return new Response(webStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Length": String(chunkSize),
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        },
      });
    }

    const webStream = createAbortablePublicStream(
      resolved.absPath,
      request.signal,
    );

    return new Response(webStream, {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(fileSize),
      },
    });
  } catch (err) {
    console.error("[api/media/[publicId]] GET error:", err);
    return NextResponse.json(
      { error: "Media delivery temporarily unavailable.", code: "SERVICE_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

import fs from "node:fs";
import fsp from "node:fs/promises";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, mediaAssets, mediaSlots, testimonials } from "@/db";
import { resolveStoragePath } from "@/server/media/storage";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function resolvePublishedAssetFile(
  publicId: string,
  requestedVariant: string | null,
) {
  if (!UUID_RE.test(publicId)) {
    return null;
  }

  const db = getDb();

  // Check if asset is publicly published via an active website media slot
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
    .where(eq(mediaAssets.publicId, publicId))
    .limit(1);

  // Or publicly published as an active testimonial's profile photograph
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
        and(eq(mediaAssets.publicId, publicId), eq(mediaAssets.kind, "image")),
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
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await context.params;
  const variant = new URL(request.url).searchParams.get("variant");
  const resolved = await resolvePublishedAssetFile(publicId, variant);

  if (!resolved) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const baseHeaders: Record<string, string> = {
    "Content-Type": resolved.contentType,
    "Accept-Ranges": "bytes",
    ETag: resolved.etag,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };

  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch === resolved.etag) {
    return new Response(null, { status: 304, headers: baseHeaders });
  }

  const fileSize = resolved.stat.size;
  const rangeHeader = request.headers.get("range");

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2]
      ? Math.min(Number.parseInt(match[2], 10), fileSize - 1)
      : fileSize - 1;

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      start > end ||
      start >= fileSize
    ) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const nodeStream = fs.createReadStream(resolved.absPath, { start, end });
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

    return new Response(webStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Length": String(chunkSize),
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
      },
    });
  }

  const nodeStream = fs.createReadStream(resolved.absPath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new Response(webStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
}

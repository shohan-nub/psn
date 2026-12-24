import fs from "node:fs";
import fsp from "node:fs/promises";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, mediaAssets } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { resolveStoragePath } from "@/server/media/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id: rawId } = await context.params;
  const assetId = Number.parseInt(rawId, 10);
  if (!Number.isFinite(assetId) || assetId <= 0 || String(assetId) !== rawId) {
    return NextResponse.json({ error: "Invalid asset id." }, { status: 400 });
  }

  const url = new URL(request.url);
  const variant = url.searchParams.get("variant") ?? "original";

  const db = getDb();
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, assetId))
    .limit(1);

  if (!asset) {
    return NextResponse.json({ error: "Asset not found." }, { status: 404 });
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
    return NextResponse.json(
      { error: `Variant "${variant}" is not available yet.` },
      { status: 404 },
    );
  }

  let absPath: string;
  let stat: fs.Stats;
  try {
    absPath = resolveStoragePath(relPath);
    stat = await fsp.stat(absPath);
  } catch {
    return NextResponse.json(
      { error: "Stored media file is missing on disk." },
      { status: 404 },
    );
  }

  const fileSize = stat.size;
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
    const nodeStream = fs.createReadStream(absPath, { start, end });
    const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

    return new Response(webStream, {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(chunkSize),
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const nodeStream = fs.createReadStream(absPath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new Response(webStream, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(fileSize),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
    },
  });
}

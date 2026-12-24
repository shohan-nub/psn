import "server-only";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import Busboy from "busboy";
import { imageSizeFromFile } from "image-size/fromFile";
import type { MediaKind } from "@/db/schema";
import {
  buildOriginalRelPath,
  ensureStorageDirectories,
  resolveStoragePath,
  validateMediaUploadFile,
} from "./storage";

export interface StreamedUploadResult {
  publicId: string;
  kind: MediaKind;
  originalFilename: string;
  mimeType: string;
  extension: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  originalRelPath: string;
}

export class UploadError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "UploadError";
    this.status = status;
  }
}

/**
 * Streams a multipart/form-data file upload directly to local disk via busboy
 * without buffering the file payload into RAM. Enforces format allowlist and
 * maximum upload size while streaming.
 */
export async function streamMultipartUploadToDisk(
  request: Request,
  options: {
    maxUploadBytes: number;
    expectedKind?: MediaKind;
  },
): Promise<StreamedUploadResult> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    throw new UploadError(
      "Expected multipart/form-data upload with a 'file' field.",
      400,
    );
  }

  if (!request.body) {
    throw new UploadError("Empty upload request body.", 400);
  }

  const root = await ensureStorageDirectories();
  const publicId = crypto.randomUUID();
  const tempPath = path.join(root, "tmp", `${publicId}.part`);

  const nodeStream = Readable.fromWeb(
    request.body as unknown as WebReadableStream<Uint8Array>,
  );

  let uploadDescriptor: {
    kind: MediaKind;
    extension: string;
    canonicalMimeType: string;
    sanitizedFilename: string;
  } | null = null;
  let byteSize = 0;
  let fileReceived = false;
  let writeStream: fs.WriteStream | null = null;
  let writeCompletedPromise: Promise<void> | null = null;

  const cleanupTemp = async () => {
    try {
      if (writeStream && !writeStream.destroyed) {
        writeStream.destroy();
      }
    } catch {
      // ignore
    }
    try {
      await fsp.unlink(tempPath);
    } catch {
      // ignore
    }
  };

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        nodeStream.unpipe(bb);
        nodeStream.destroy();
        bb.destroy();
        if (writeStream && !writeStream.destroyed) {
          writeStream.destroy();
        }
        reject(err);
      };

      const bb = Busboy({
        headers: {
          "content-type": contentType,
        },
        limits: {
          files: 1,
          fileSize: options.maxUploadBytes,
        },
      });

      bb.on("file", (_fieldName, fileStream, info) => {
        if (fileReceived) {
          fileStream.resume();
          return;
        }
        fileReceived = true;

        const validated = validateMediaUploadFile(
          info.filename ?? "upload",
          info.mimeType ?? "",
        );

        if ("error" in validated) {
          fileStream.resume();
          fail(new UploadError(validated.error, 400));
          return;
        }

        if (options.expectedKind && validated.kind !== options.expectedKind) {
          fileStream.resume();
          fail(
            new UploadError(
              `Replacement file must be a ${options.expectedKind} matching the existing asset type.`,
              400,
            ),
          );
          return;
        }

        uploadDescriptor = validated;
        writeStream = fs.createWriteStream(tempPath, { flags: "wx" });

        writeCompletedPromise = new Promise<void>((resWrite, rejWrite) => {
          writeStream!.once("finish", resWrite);
          writeStream!.once("error", rejWrite);
        });

        fileStream.on("data", (chunk: Buffer) => {
          byteSize += chunk.length;
        });

        fileStream.on("limit", () => {
          const maxMb = Math.round(options.maxUploadBytes / (1024 * 1024));
          fileStream.unpipe(writeStream ?? undefined);
          fileStream.resume();
          fail(
            new UploadError(
              `File exceeds the maximum configured upload limit of ${maxMb} MB.`,
              413,
            ),
          );
        });

        fileStream.on("error", (err) => {
          fail(
            new UploadError(
              err instanceof Error ? err.message : "Upload stream interrupted.",
              400,
            ),
          );
        });

        writeStream.on("error", (err) => {
          fail(
            new UploadError(
              `Failed writing media file to storage: ${err.message}`,
              500,
            ),
          );
        });

        fileStream.pipe(writeStream);
      });

      bb.on("error", (err) => {
        fail(
          new UploadError(
            err instanceof Error ? err.message : "Invalid multipart upload.",
            400,
          ),
        );
      });

      bb.on("close", () => {
        if (settled) return;
        settled = true;
        resolve();
      });

      nodeStream.on("error", (err) => {
        fail(
          new UploadError(
            err instanceof Error ? err.message : "Client upload aborted.",
            400,
          ),
        );
      });

      nodeStream.pipe(bb);
    });

    if (writeCompletedPromise) {
      await writeCompletedPromise;
    }

    if (!fileReceived || !uploadDescriptor || byteSize <= 0) {
      await cleanupTemp();
      throw new UploadError(
        "No valid file payload was provided in the upload request.",
        400,
      );
    }

    const descriptor = uploadDescriptor as {
      kind: MediaKind;
      extension: string;
      canonicalMimeType: string;
      sanitizedFilename: string;
    };

    const originalRelPath = buildOriginalRelPath(
      publicId,
      descriptor.extension,
    );
    const finalAbsPath = resolveStoragePath(originalRelPath);

    await fsp.rename(tempPath, finalAbsPath);

    let width: number | null = null;
    let height: number | null = null;

    if (descriptor.kind === "image") {
      try {
        const dims = await imageSizeFromFile(finalAbsPath);
        if (typeof dims.width === "number" && dims.width > 0) {
          width = dims.width;
        }
        if (typeof dims.height === "number" && dims.height > 0) {
          height = dims.height;
        }
      } catch {
        // Non-fatal: dimensions remain null if header cannot be parsed
      }
    }

    return {
      publicId,
      kind: descriptor.kind,
      originalFilename: descriptor.sanitizedFilename,
      mimeType: descriptor.canonicalMimeType,
      extension: descriptor.extension,
      byteSize,
      width,
      height,
      originalRelPath,
    };
  } catch (err) {
    await cleanupTemp();
    throw err;
  }
}

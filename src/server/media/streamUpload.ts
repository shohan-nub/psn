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
  verifyFileMagicSignature,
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

const MULTIPART_OVERHEAD_BYTES = 2 * 1024 * 1024; // 2 MB envelope slack

/**
 * Streams a multipart/form-data file upload directly to local disk via busboy
 * without buffering the file payload into RAM. Enforces format allowlist,
 * maximum upload size, actual binary magic-byte signature validation, and
 * image header integrity before committing into persistent `originals/`.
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

  // Reject obviously oversized requests before touching disk.
  const declaredLenHeader = request.headers.get("content-length");
  if (declaredLenHeader) {
    const declaredLen = Number.parseInt(declaredLenHeader, 10);
    if (
      Number.isFinite(declaredLen) &&
      declaredLen > options.maxUploadBytes + MULTIPART_OVERHEAD_BYTES
    ) {
      const maxMb = Math.round(options.maxUploadBytes / (1024 * 1024));
      throw new UploadError(
        `File exceeds the maximum configured upload limit of ${maxMb} MB.`,
        413,
      );
    }
  }

  if (!request.body) {
    throw new UploadError("Empty upload request body.", 400);
  }

  const root = await ensureStorageDirectories();
  const publicId = crypto.randomUUID();
  const tempPath = path.join(root, "tmp", `${publicId}.part`);
  let committedFinalPath: string | null = null;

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
    if (committedFinalPath) {
      try {
        await fsp.unlink(committedFinalPath);
      } catch {
        // ignore
      }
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
          fields: 20,
          fieldSize: 64 * 1024,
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

        fileStream.on("error", () => {
          fail(new UploadError("Upload stream was interrupted.", 400));
        });

        writeStream.on("error", (err) => {
          console.error("[media/streamUpload] Disk write error:", err);
          fail(
            new UploadError(
              "Failed writing media file to persistent storage.",
              500,
            ),
          );
        });

        fileStream.pipe(writeStream);
      });

      bb.on("error", () => {
        fail(new UploadError("Invalid multipart upload payload.", 400));
      });

      bb.on("close", () => {
        if (settled) return;
        settled = true;
        resolve();
      });

      nodeStream.on("error", () => {
        fail(new UploadError("Client upload connection was aborted.", 400));
      });

      nodeStream.pipe(bb);
    });

    if (writeCompletedPromise) {
      await writeCompletedPromise;
    }

    if (!fileReceived || !uploadDescriptor || byteSize <= 0) {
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

    // Validate actual binary magic bytes before moving out of tmp/
    const signatureCheck = await verifyFileMagicSignature(
      tempPath,
      descriptor.kind,
      descriptor.extension,
    );
    if (!signatureCheck.ok) {
      throw new UploadError(signatureCheck.error, 400);
    }

    let width: number | null = null;
    let height: number | null = null;

    if (descriptor.kind === "image") {
      try {
        const dims = await imageSizeFromFile(tempPath);
        if (
          typeof dims.width === "number" &&
          dims.width > 0 &&
          typeof dims.height === "number" &&
          dims.height > 0
        ) {
          width = dims.width;
          height = dims.height;
        } else {
          throw new UploadError(
            "Uploaded image file appears corrupted or has invalid dimensions.",
            400,
          );
        }
      } catch (err) {
        if (err instanceof UploadError) throw err;
        throw new UploadError(
          "Uploaded file could not be decoded as a valid image.",
          400,
        );
      }
    }

    const originalRelPath = buildOriginalRelPath(
      publicId,
      descriptor.extension,
    );
    const finalAbsPath = resolveStoragePath(originalRelPath);

    await fsp.rename(tempPath, finalAbsPath);
    committedFinalPath = finalAbsPath;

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

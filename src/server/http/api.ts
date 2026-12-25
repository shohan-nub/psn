import "server-only";
import { NextResponse } from "next/server";
import { classifyDatabaseError, type MediaAsset } from "@/db";
import {
  requireAdminApi,
  verifySameOrigin,
  type ActiveAdminSession,
} from "@/server/auth/session";
import { UploadError } from "@/server/media/streamUpload";

export const NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

const STRICT_POSITIVE_INT_RE = /^[1-9]\d{0,15}$/;

export function apiJson<T>(
  data: T,
  status = 200,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: extraHeaders
      ? { ...NO_STORE_HEADERS, ...extraHeaders }
      : NO_STORE_HEADERS,
  });
}

export function apiError(
  error: string,
  status: number,
  options?: {
    code?: string;
    extra?: Record<string, unknown>;
    headers?: Record<string, string>;
  },
): NextResponse {
  return NextResponse.json(
    {
      error,
      code: options?.code ?? defaultErrorCode(status),
      ...(options?.extra ?? {}),
    },
    {
      status,
      headers: options?.headers
        ? { ...NO_STORE_HEADERS, ...options.headers }
        : NO_STORE_HEADERS,
    },
  );
}

function defaultErrorCode(status: number): string {
  switch (status) {
    case 400:
      return "BAD_REQUEST";
    case 401:
      return "UNAUTHORIZED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    case 413:
      return "PAYLOAD_TOO_LARGE";
    case 429:
      return "RATE_LIMITED";
    case 503:
      return "SERVICE_UNAVAILABLE";
    default:
      return status >= 500 ? "INTERNAL_ERROR" : "ERROR";
  }
}

export type AdminAuthResult =
  | { ok: true; session: ActiveAdminSession }
  | { ok: false; response: NextResponse };

/**
 * Independently enforces authentication (MariaDB session + active admin role)
 * and, for state-changing HTTP methods, same-origin CSRF protection.
 */
export async function requireAuthorizedAdmin(
  request: Request,
  options?: { checkOrigin?: boolean },
): Promise<AdminAuthResult> {
  const method = request.method.toUpperCase();
  const shouldCheckOrigin =
    options?.checkOrigin ??
    (method !== "GET" && method !== "HEAD" && method !== "OPTIONS");

  if (shouldCheckOrigin) {
    const originCheck = verifySameOrigin(request);
    if (!originCheck.ok) {
      return {
        ok: false,
        response: apiError(
          originCheck.reason ?? "Cross-origin request rejected.",
          403,
          { code: "CSRF_ORIGIN_REJECTED" },
        ),
      };
    }
  }

  let session: ActiveAdminSession | null;
  try {
    session = await requireAdminApi();
  } catch (err) {
    // Allow Next.js 16 prerender/dynamic bailout signals to propagate untouched.
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      typeof (err as { digest?: unknown }).digest === "string"
    ) {
      throw err;
    }
    console.error("[auth/session] Verification failed:", err);
    return {
      ok: false,
      response: apiError(
        "Authentication service is temporarily unavailable.",
        503,
        { code: "AUTH_UNAVAILABLE" },
      ),
    };
  }

  if (!session) {
    return {
      ok: false,
      response: apiError("Unauthorized", 401, { code: "UNAUTHORIZED" }),
    };
  }

  return { ok: true, session };
}

export function parsePositiveIntId(raw: string): number | null {
  if (!STRICT_POSITIVE_INT_RE.test(raw)) return null;
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export function parsePaginationParams(
  url: URL,
  options: { defaultLimit: number; maxLimit: number },
): PaginationParams {
  const rawPage = url.searchParams.get("page");
  const rawLimit = url.searchParams.get("limit");

  const parsedPage = rawPage ? Number.parseInt(rawPage, 10) : 1;
  const parsedLimit = rawLimit
    ? Number.parseInt(rawLimit, 10)
    : options.defaultLimit;

  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.min(10_000, parsedPage)
      : 1;
  const limit =
    Number.isFinite(parsedLimit) && parsedLimit >= 1
      ? Math.min(options.maxLimit, parsedLimit)
      : options.defaultLimit;

  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

export function buildPaginationMeta(params: {
  page: number;
  limit: number;
  total: number;
}) {
  const totalPages = Math.max(1, Math.ceil(params.total / params.limit));
  return {
    page: params.page,
    limit: params.limit,
    total: params.total,
    totalPages,
    hasMore: params.page < totalPages,
  };
}

/** Escapes SQL LIKE wildcards (`\`, `%`, `_`) for safe substring matching. */
export function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function readJsonBody(
  request: Request,
  maxBytes = 128 * 1024,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declared = Number.parseInt(contentLength, 10);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        response: apiError("Request JSON payload is too large.", 413),
      };
    }
  }

  try {
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      return {
        ok: false,
        response: apiError("Request JSON payload is too large.", 413),
      };
    }
    const data: unknown = JSON.parse(text);
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: apiError("Invalid JSON request body.", 400, {
        code: "INVALID_JSON",
      }),
    };
  }
}

export function handleApiError(
  tag: string,
  err: unknown,
  fallbackMessage: string,
): NextResponse {
  if (err instanceof UploadError) {
    return apiError(err.message, err.status, {
      code: err.status === 413 ? "PAYLOAD_TOO_LARGE" : "UPLOAD_ERROR",
    });
  }

  console.error(`[${tag}] Error:`, err);
  const classified = classifyDatabaseError(err, fallbackMessage);
  return apiError(classified.message, classified.status, {
    code: classified.code,
  });
}

export interface SerializedAdminMediaAsset {
  id: number;
  publicId: string;
  kind: MediaAsset["kind"];
  status: MediaAsset["status"];
  originalFilename: string;
  mimeType: string;
  extension: string;
  byteSize: number;
  processedByteSize: number | null;
  width: number | null;
  height: number | null;
  originalDurationSec: number | null;
  processedDurationSec: number | null;
  videoCodec: string | null;
  hasProcessed: boolean;
  hasPoster: boolean;
  errorMessage: string | null;
  uploadedBy: number | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Removes internal server filesystem paths (`originalRelPath`, `processedRelPath`,
 * `posterRelPath`, `sourceOriginKey`) before sending media asset records over API.
 */
export function serializeAdminMediaAsset(
  asset: MediaAsset,
): SerializedAdminMediaAsset {
  return {
    id: asset.id,
    publicId: asset.publicId,
    kind: asset.kind,
    status: asset.status,
    originalFilename: asset.originalFilename,
    mimeType: asset.mimeType,
    extension: asset.extension,
    byteSize: asset.byteSize,
    processedByteSize: asset.processedByteSize,
    width: asset.width,
    height: asset.height,
    originalDurationSec: asset.originalDurationSec,
    processedDurationSec: asset.processedDurationSec,
    videoCodec: asset.videoCodec,
    hasProcessed: Boolean(asset.processedRelPath),
    hasPoster: Boolean(asset.posterRelPath),
    errorMessage: asset.errorMessage,
    uploadedBy: asset.uploadedBy,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

export type ParsedByteRange =
  | { kind: "valid"; start: number; end: number }
  | { kind: "invalid" };

/**
 * RFC 9110 single byte-range parser supporting `bytes=start-end`,
 * `bytes=start-`, and suffix ranges `bytes=-length`.
 */
export function parseHttpByteRange(
  rangeHeader: string,
  fileSize: number,
): ParsedByteRange {
  if (fileSize <= 0) return { kind: "invalid" };
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return { kind: "invalid" };

  const startRaw = match[1] ?? "";
  const endRaw = match[2] ?? "";
  if (!startRaw && !endRaw) return { kind: "invalid" };

  if (!startRaw && endRaw) {
    // Suffix byte range: last N bytes
    const suffixLen = Number.parseInt(endRaw, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
      return { kind: "invalid" };
    }
    const start = Math.max(0, fileSize - suffixLen);
    return { kind: "valid", start, end: fileSize - 1 };
  }

  const start = Number.parseInt(startRaw, 10);
  const end = endRaw
    ? Math.min(Number.parseInt(endRaw, 10), fileSize - 1)
    : fileSize - 1;

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    start > end ||
    start >= fileSize
  ) {
    return { kind: "invalid" };
  }

  return { kind: "valid", start, end };
}

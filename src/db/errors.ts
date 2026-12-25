import "server-only";

export interface ClassifiedDbError {
  status: number;
  code: string;
  message: string;
  isDbError: boolean;
}

interface MysqlLikeError {
  code?: unknown;
  errno?: unknown;
  cause?: unknown;
}

export function extractDbErrorCode(err: unknown): string | null {
  if (!err || typeof err !== "object") return null;
  const record = err as MysqlLikeError;
  if (typeof record.code === "string" && record.code.length > 0) {
    return record.code;
  }
  if (record.cause && typeof record.cause === "object") {
    const causeCode = (record.cause as MysqlLikeError).code;
    if (typeof causeCode === "string" && causeCode.length > 0) {
      return causeCode;
    }
  }
  return null;
}

/**
 * Classifies MariaDB / mysql2 driver errors into safe HTTP status codes and
 * sanitized messages without ever exposing SQL statements, credentials, host
 * addresses, or stack traces to API callers.
 */
export function classifyDatabaseError(
  err: unknown,
  fallbackMessage = "Database operation failed.",
): ClassifiedDbError {
  const code = extractDbErrorCode(err);

  switch (code) {
    case "ER_DUP_ENTRY":
      return {
        status: 409,
        code: "CONFLICT",
        message: "A conflicting record already exists.",
        isDbError: true,
      };
    case "ER_NO_REFERENCED_ROW":
    case "ER_NO_REFERENCED_ROW_2":
      return {
        status: 400,
        code: "INVALID_REFERENCE",
        message: "A referenced record does not exist.",
        isDbError: true,
      };
    case "ER_ROW_IS_REFERENCED":
    case "ER_ROW_IS_REFERENCED_2":
      return {
        status: 409,
        code: "RESOURCE_IN_USE",
        message: "This record is still referenced and cannot be removed.",
        isDbError: true,
      };
    case "ER_DATA_TOO_LONG":
    case "WARN_DATA_TRUNCATED":
    case "ER_TRUNCATED_WRONG_VALUE":
    case "ER_BAD_NULL_ERROR":
      return {
        status: 400,
        code: "INVALID_DATA",
        message: "One or more fields contain invalid or oversized values.",
        isDbError: true,
      };
    case "ER_LOCK_WAIT_TIMEOUT":
    case "ER_LOCK_DEADLOCK":
      return {
        status: 503,
        code: "DATABASE_BUSY",
        message: "Database was busy handling a concurrent update. Please retry.",
        isDbError: true,
      };
    case "ECONNREFUSED":
    case "ETIMEDOUT":
    case "ECONNRESET":
    case "PROTOCOL_CONNECTION_LOST":
    case "PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR":
    case "ER_CON_COUNT_ERROR":
    case "POOL_ENQUEUELIMIT":
      return {
        status: 503,
        code: "DATABASE_UNAVAILABLE",
        message: "Database service is temporarily unavailable.",
        isDbError: true,
      };
    default:
      return {
        status: 500,
        code: "INTERNAL_ERROR",
        message: fallbackMessage,
        isDbError: Boolean(code && code.startsWith("ER_")),
      };
  }
}

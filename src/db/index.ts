import "server-only";

export {
  getDb,
  getPool,
  checkDatabaseHealth,
  closeDatabasePool,
  type AppDatabase,
  type AppTransaction,
  type DbOrTx,
  type DatabaseHealth,
} from "./client";
export {
  classifyDatabaseError,
  extractDbErrorCode,
  type ClassifiedDbError,
} from "./errors";
export * from "./schema";

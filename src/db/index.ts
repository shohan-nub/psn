import "server-only";

export {
  getDb,
  getPool,
  checkDatabaseHealth,
  closeDatabasePool,
  type AppDatabase,
  type DatabaseHealth,
} from "./client";
export * from "./schema";

import mysql from "mysql2/promise";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema";

export type AppDatabase = MySql2Database<typeof schema>;
export type AppTransaction = Parameters<
  Parameters<AppDatabase["transaction"]>[0]
>[0];
export type DbOrTx = AppDatabase | AppTransaction;

type DbGlobal = typeof globalThis & {
  __psnDbPool?: mysql.Pool;
  __psnDb?: AppDatabase;
};

const globalForDb = globalThis as DbGlobal;

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Please set DATABASE_URL in .env.local.",
    );
  }
  return url;
}

export function getPool(): mysql.Pool {
  if (!globalForDb.__psnDbPool) {
    globalForDb.__psnDbPool = mysql.createPool({
      uri: getDatabaseUrl(),
      waitForConnections: true,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: 60_000,
      queueLimit: 50,
      connectTimeout: 10_000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10_000,
      charset: "utf8mb4",
      timezone: "Z",
      decimalNumbers: true,
    });
  }
  return globalForDb.__psnDbPool;
}

export function getDb(): AppDatabase {
  if (!globalForDb.__psnDb) {
    globalForDb.__psnDb = drizzle(getPool(), { schema, mode: "default" });
  }
  return globalForDb.__psnDb;
}

export interface DatabaseHealth {
  ok: boolean;
  latencyMs: number;
  version: string | null;
  database: string | null;
  error: string | null;
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const startedAt = Date.now();
  try {
    const pool = getPool();
    const [rows] = await pool.query<mysql.RowDataPacket[]>({
      sql: "SELECT VERSION() AS version, DATABASE() AS dbName",
      timeout: 5_000,
    });
    const row = rows[0];
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
      version: typeof row?.version === "string" ? row.version : null,
      database: typeof row?.dbName === "string" ? row.dbName : null,
      error: null,
    };
  } catch (err) {
    console.error("[db/client] Health check failed:", err);
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      version: null,
      database: null,
      // Never expose host, port, credentials, or driver stack details to clients
      error: "Database connection unavailable.",
    };
  }
}

export async function closeDatabasePool(): Promise<void> {
  if (globalForDb.__psnDbPool) {
    await globalForDb.__psnDbPool.end();
    globalForDb.__psnDbPool = undefined;
    globalForDb.__psnDb = undefined;
  }
}

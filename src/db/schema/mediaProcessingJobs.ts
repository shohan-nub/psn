import {
  bigint,
  datetime,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  tinyint,
  varchar,
} from "drizzle-orm/mysql-core";
import { mediaAssets, mediaStatusValues } from "./mediaAssets";

export const mediaProcessingJobs = mysqlTable(
  "media_processing_jobs",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    assetId: bigint("asset_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "cascade" }),
    jobType: varchar("job_type", { length: 48 })
      .notNull()
      .default("video_transcode"),
    status: mysqlEnum("status", mediaStatusValues).notNull().default("uploaded"),
    progress: tinyint("progress", { unsigned: true }).notNull().default(0),
    maxClipSeconds: int("max_clip_seconds", { unsigned: true })
      .notNull()
      .default(10),
    attempts: int("attempts", { unsigned: true }).notNull().default(0),
    maxAttempts: int("max_attempts", { unsigned: true }).notNull().default(3),
    workerId: varchar("worker_id", { length: 96 }),
    startedAt: datetime("started_at", { mode: "date" }),
    completedAt: datetime("completed_at", { mode: "date" }),
    errorMessage: text("error_message"),
    metadataJson: text("metadata_json"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    index("idx_media_jobs_status").on(table.status),
    index("idx_media_jobs_asset_id").on(table.assetId),
    index("idx_media_jobs_created_at").on(table.createdAt),
  ],
);

export type MediaProcessingJob = typeof mediaProcessingJobs.$inferSelect;
export type NewMediaProcessingJob = typeof mediaProcessingJobs.$inferInsert;

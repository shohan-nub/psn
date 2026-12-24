import {
  bigint,
  char,
  double,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { adminUsers } from "./adminUsers";

export const mediaKindValues = ["image", "video"] as const;
export type MediaKind = (typeof mediaKindValues)[number];

export const mediaStatusValues = [
  "uploaded",
  "processing",
  "ready",
  "failed",
] as const;
export type MediaStatus = (typeof mediaStatusValues)[number];

export const mediaAssets = mysqlTable(
  "media_assets",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    publicId: char("public_id", { length: 36 }).notNull(),
    sourceOriginKey: varchar("source_origin_key", { length: 191 }),
    kind: mysqlEnum("kind", mediaKindValues).notNull(),
    status: mysqlEnum("status", mediaStatusValues).notNull().default("uploaded"),
    originalFilename: varchar("original_filename", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    extension: varchar("extension", { length: 16 }).notNull(),
    byteSize: bigint("byte_size", { mode: "number", unsigned: true }).notNull(),
    processedByteSize: bigint("processed_byte_size", {
      mode: "number",
      unsigned: true,
    }),
    width: int("width", { unsigned: true }),
    height: int("height", { unsigned: true }),
    originalDurationSec: double("original_duration_sec"),
    processedDurationSec: double("processed_duration_sec"),
    videoCodec: varchar("video_codec", { length: 64 }),
    originalRelPath: varchar("original_rel_path", { length: 512 }).notNull(),
    processedRelPath: varchar("processed_rel_path", { length: 512 }),
    posterRelPath: varchar("poster_rel_path", { length: 512 }),
    errorMessage: text("error_message"),
    uploadedBy: bigint("uploaded_by", {
      mode: "number",
      unsigned: true,
    }).references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    uniqueIndex("uq_media_assets_public_id").on(table.publicId),
    uniqueIndex("uq_media_assets_source_origin_key").on(table.sourceOriginKey),
    index("idx_media_assets_kind").on(table.kind),
    index("idx_media_assets_status").on(table.status),
    index("idx_media_assets_created_at").on(table.createdAt),
    index("idx_media_assets_filename").on(table.originalFilename),
  ],
);

export type MediaAsset = typeof mediaAssets.$inferSelect;
export type NewMediaAsset = typeof mediaAssets.$inferInsert;

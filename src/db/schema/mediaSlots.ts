import {
  bigint,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { adminUsers } from "./adminUsers";
import { mediaAssets } from "./mediaAssets";

export const slotAcceptedKindValues = ["image", "video", "any"] as const;
export type SlotAcceptedKind = (typeof slotAcceptedKindValues)[number];

export const mediaSlots = mysqlTable(
  "media_slots",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    sectionKey: varchar("section_key", { length: 64 }).notNull(),
    slotKey: varchar("slot_key", { length: 96 }).notNull(),
    sectionLabel: varchar("section_label", { length: 120 }).notNull(),
    slotLabel: varchar("slot_label", { length: 140 }).notNull(),
    description: varchar("description", { length: 255 }),
    acceptedKind: mysqlEnum("accepted_kind", slotAcceptedKindValues)
      .notNull()
      .default("any"),
    sectionOrder: int("section_order", { unsigned: true }).notNull().default(0),
    slotOrder: int("slot_order", { unsigned: true }).notNull().default(0),
    assetId: bigint("asset_id", { mode: "number", unsigned: true }).references(
      () => mediaAssets.id,
      { onDelete: "set null" },
    ),
    defaultAssetId: bigint("default_asset_id", {
      mode: "number",
      unsigned: true,
    }).references(() => mediaAssets.id, { onDelete: "set null" }),
    defaultStaticPath: varchar("default_static_path", { length: 512 }),
    updatedBy: bigint("updated_by", {
      mode: "number",
      unsigned: true,
    }).references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    uniqueIndex("uq_media_slots_section_slot").on(
      table.sectionKey,
      table.slotKey,
    ),
    index("idx_media_slots_section_key").on(table.sectionKey),
    index("idx_media_slots_asset_id").on(table.assetId),
    index("idx_media_slots_default_asset_id").on(table.defaultAssetId),
  ],
);

export type MediaSlot = typeof mediaSlots.$inferSelect;
export type NewMediaSlot = typeof mediaSlots.$inferInsert;

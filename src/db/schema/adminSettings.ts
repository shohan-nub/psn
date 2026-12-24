import {
  bigint,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { adminUsers } from "./adminUsers";

export const adminSettings = mysqlTable("admin_settings", {
  key: varchar("setting_key", { length: 64 }).primaryKey(),
  value: varchar("setting_value", { length: 255 }).notNull(),
  updatedBy: bigint("updated_by", {
    mode: "number",
    unsigned: true,
  }).references(() => adminUsers.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export type AdminSetting = typeof adminSettings.$inferSelect;

import {
  bigint,
  boolean,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  tinyint,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { adminUsers } from "./adminUsers";
import { mediaAssets } from "./mediaAssets";

export const testimonialCategoryValues = [
  "Brand Film",
  "Product Commercial",
  "Paid Social",
  "Creative Direction",
  "Brand Identity",
  "General",
] as const;
export type TestimonialCategory = (typeof testimonialCategoryValues)[number];

export const testimonialRowValues = [
  "auto",
  "row_1",
  "row_2",
  "row_3",
] as const;
export type TestimonialMarqueeRow = (typeof testimonialRowValues)[number];

export const testimonials = mysqlTable(
  "testimonials",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    sourceKey: varchar("source_key", { length: 96 }),
    reviewerName: varchar("reviewer_name", { length: 140 }).notNull(),
    reviewerRole: varchar("reviewer_role", { length: 140 })
      .notNull()
      .default(""),
    companyName: varchar("company_name", { length: 160 })
      .notNull()
      .default(""),
    reviewText: text("review_text").notNull(),
    category: mysqlEnum("category", testimonialCategoryValues)
      .notNull()
      .default("General"),
    rating: tinyint("rating", { unsigned: true }).notNull().default(5),
    profileMediaId: bigint("profile_media_id", {
      mode: "number",
      unsigned: true,
    }).references(() => mediaAssets.id, { onDelete: "set null" }),
    marqueeRow: mysqlEnum("marquee_row", testimonialRowValues)
      .notNull()
      .default("auto"),
    displayOrder: int("display_order", { unsigned: true })
      .notNull()
      .default(0),
    isActive: boolean("is_active").notNull().default(true),
    isFeatured: boolean("is_featured").notNull().default(false),
    isPlaceholder: boolean("is_placeholder").notNull().default(false),
    isVerified: boolean("is_verified").notNull().default(false),
    createdBy: bigint("created_by", {
      mode: "number",
      unsigned: true,
    }).references(() => adminUsers.id, { onDelete: "set null" }),
    updatedBy: bigint("updated_by", {
      mode: "number",
      unsigned: true,
    }).references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => [
    uniqueIndex("uq_testimonials_source_key").on(table.sourceKey),
    index("idx_testimonials_is_active").on(table.isActive),
    index("idx_testimonials_category").on(table.category),
    index("idx_testimonials_display_order").on(table.displayOrder),
    index("idx_testimonials_marquee_row").on(table.marqueeRow),
    index("idx_testimonials_profile_media_id").on(table.profileMediaId),
  ],
);

export type TestimonialRecord = typeof testimonials.$inferSelect;
export type NewTestimonialRecord = typeof testimonials.$inferInsert;

import "server-only";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  mediaAssets,
  testimonialCategoryValues,
  testimonialRowValues,
  testimonials,
  type DbOrTx,
} from "@/db";

export const createTestimonialSchema = z.object({
  reviewerName: z
    .string()
    .trim()
    .min(2, "Reviewer name must be at least 2 characters.")
    .max(140, "Reviewer name cannot exceed 140 characters."),
  reviewerRole: z
    .string()
    .trim()
    .max(140, "Designation cannot exceed 140 characters.")
    .optional()
    .default(""),
  companyName: z
    .string()
    .trim()
    .max(160, "Company name cannot exceed 160 characters.")
    .optional()
    .default(""),
  reviewText: z
    .string()
    .trim()
    .min(15, "Review text must be at least 15 characters.")
    .max(600, "Review text cannot exceed 600 characters."),
  category: z.enum(testimonialCategoryValues).default("General"),
  rating: z.coerce
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5.")
    .default(5),
  profileMediaId: z.number().int().positive().nullable().optional(),
  marqueeRow: z.enum(testimonialRowValues).default("auto"),
  displayOrder: z.coerce
    .number()
    .int()
    .min(0, "Display order must be 0 or higher.")
    .max(9999, "Display order cannot exceed 9999.")
    .optional(),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  isPlaceholder: z.boolean().optional().default(false),
  isVerified: z.boolean().optional().default(false),
});

export const updateTestimonialSchema = z
  .object({
    reviewerName: z
      .string()
      .trim()
      .min(2, "Reviewer name must be at least 2 characters.")
      .max(140, "Reviewer name cannot exceed 140 characters.")
      .optional(),
    reviewerRole: z
      .string()
      .trim()
      .max(140, "Designation cannot exceed 140 characters.")
      .optional(),
    companyName: z
      .string()
      .trim()
      .max(160, "Company name cannot exceed 160 characters.")
      .optional(),
    reviewText: z
      .string()
      .trim()
      .min(15, "Review text must be at least 15 characters.")
      .max(600, "Review text cannot exceed 600 characters.")
      .optional(),
    category: z.enum(testimonialCategoryValues).optional(),
    rating: z.coerce
      .number()
      .int("Rating must be a whole number.")
      .min(1, "Rating must be between 1 and 5.")
      .max(5, "Rating must be between 1 and 5.")
      .optional(),
    profileMediaId: z.number().int().positive().nullable().optional(),
    marqueeRow: z.enum(testimonialRowValues).optional(),
    displayOrder: z.coerce
      .number()
      .int()
      .min(0, "Display order must be 0 or higher.")
      .max(9999, "Display order cannot exceed 9999.")
      .optional(),
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
    isPlaceholder: z.boolean().optional(),
    isVerified: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided to update.",
  });

export async function validateProfileMediaAsset(
  db: DbOrTx,
  mediaId: number | null | undefined,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (mediaId == null) {
    return { ok: true };
  }

  const [asset] = await db
    .select({
      id: mediaAssets.id,
      kind: mediaAssets.kind,
      status: mediaAssets.status,
    })
    .from(mediaAssets)
    .where(eq(mediaAssets.id, mediaId))
    .limit(1);

  if (!asset) {
    return {
      ok: false,
      status: 404,
      error: "Selected profile image was not found in the Media Library.",
    };
  }

  if (asset.kind !== "image") {
    return {
      ok: false,
      status: 400,
      error: "Reviewer profile pictures accept image files only (JPG, PNG, WebP, AVIF).",
    };
  }

  if (asset.status !== "ready") {
    return {
      ok: false,
      status: 409,
      error: "Selected profile image is not ready to publish.",
    };
  }

  return { ok: true };
}

export async function fetchEnrichedTestimonialById(
  db: DbOrTx,
  id: number,
) {
  const [row] = await db
    .select({
      id: testimonials.id,
      sourceKey: testimonials.sourceKey,
      reviewerName: testimonials.reviewerName,
      reviewerRole: testimonials.reviewerRole,
      companyName: testimonials.companyName,
      reviewText: testimonials.reviewText,
      category: testimonials.category,
      rating: testimonials.rating,
      profileMediaId: testimonials.profileMediaId,
      marqueeRow: testimonials.marqueeRow,
      displayOrder: testimonials.displayOrder,
      isActive: testimonials.isActive,
      isFeatured: testimonials.isFeatured,
      isPlaceholder: testimonials.isPlaceholder,
      isVerified: testimonials.isVerified,
      createdAt: testimonials.createdAt,
      updatedAt: testimonials.updatedAt,
      mediaId: mediaAssets.id,
      mediaPublicId: mediaAssets.publicId,
      mediaFilename: mediaAssets.originalFilename,
      mediaWidth: mediaAssets.width,
      mediaHeight: mediaAssets.height,
      mediaByteSize: mediaAssets.byteSize,
      mediaMimeType: mediaAssets.mimeType,
    })
    .from(testimonials)
    .leftJoin(mediaAssets, eq(testimonials.profileMediaId, mediaAssets.id))
    .where(eq(testimonials.id, id))
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    sourceKey: row.sourceKey,
    reviewerName: row.reviewerName,
    reviewerRole: row.reviewerRole,
    companyName: row.companyName,
    reviewText: row.reviewText,
    category: row.category,
    rating: row.rating,
    profileMediaId: row.profileMediaId,
    marqueeRow: row.marqueeRow,
    displayOrder: row.displayOrder,
    isActive: row.isActive,
    isFeatured: row.isFeatured,
    isPlaceholder: row.isPlaceholder,
    isVerified: row.isVerified && !row.isPlaceholder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    profileMedia:
      row.mediaId != null
        ? {
            id: row.mediaId,
            publicId: row.mediaPublicId!,
            originalFilename: row.mediaFilename!,
            width: row.mediaWidth,
            height: row.mediaHeight,
            byteSize: row.mediaByteSize!,
            mimeType: row.mediaMimeType!,
          }
        : null,
  };
}

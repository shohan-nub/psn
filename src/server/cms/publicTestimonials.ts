import "server-only";
import fs from "node:fs";
import { cacheLife, cacheTag } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { getDb, mediaAssets, testimonials } from "@/db";
import { resolveStoragePath } from "@/server/media/storage";
import {
  distributeTestimonialsIntoRows,
  type PublicTestimonial,
  type PublicTestimonialRows,
} from "@/lib/testimonials";
import { testimonialRows as fallbackStaticRows } from "@/data/testimonials";
import { CMS_TESTIMONIALS_CACHE_TAG } from "./revalidate";

function imageFileExistsSafe(relPath: string | null | undefined): boolean {
  if (!relPath) return false;
  try {
    return fs.existsSync(resolveStoragePath(relPath));
  } catch {
    return false;
  }
}

export interface PublicTestimonialsPayload {
  totalPublished: number;
  items: readonly PublicTestimonial[];
  rows: PublicTestimonialRows;
}

function buildStaticFallbackPayload(): PublicTestimonialsPayload {
  const mapped: PublicTestimonial[] = [];
  let seq = 1;
  const rowKeys = ["row_1", "row_2", "row_3"] as const;

  for (let r = 0; r < fallbackStaticRows.length; r += 1) {
    for (const item of fallbackStaticRows[r] ?? []) {
      const [rolePart, companyPart] = item.designation
        .split("·")
        .map((s) => s.trim());
      mapped.push({
        id: seq,
        reviewerName: item.name,
        reviewerRole: rolePart || "",
        companyName: companyPart || "",
        reviewText: item.quote,
        category:
          item.discipline === "Commercial"
            ? "Product Commercial"
            : item.discipline,
        rating: item.rating,
        profileImageUrl: null,
        marqueeRow: rowKeys[r] ?? "auto",
        displayOrder: seq,
        isFeatured: false,
        isPlaceholder: true,
        isVerified: false,
        widthVariant: item.widthVariant,
      });
      seq += 1;
    }
  }

  return {
    totalPublished: mapped.length,
    items: mapped,
    rows: distributeTestimonialsIntoRows(mapped),
  };
}

/**
 * Loads all active published testimonials from MariaDB via Next.js 16 `use cache`
 * tagged with `cms-testimonials`. Invalidated immediately whenever an admin adds,
 * edits, reorders, publishes, hides, or deletes a testimonial.
 */
export async function getPublicTestimonials(): Promise<PublicTestimonialsPayload> {
  "use cache";
  cacheTag(CMS_TESTIMONIALS_CACHE_TAG);
  cacheLife({
    stale: 30,
    revalidate: 60,
    expire: 3600,
  });

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: testimonials.id,
        reviewerName: testimonials.reviewerName,
        reviewerRole: testimonials.reviewerRole,
        companyName: testimonials.companyName,
        reviewText: testimonials.reviewText,
        category: testimonials.category,
        rating: testimonials.rating,
        marqueeRow: testimonials.marqueeRow,
        displayOrder: testimonials.displayOrder,
        isFeatured: testimonials.isFeatured,
        isPlaceholder: testimonials.isPlaceholder,
        isVerified: testimonials.isVerified,
        mediaPublicId: mediaAssets.publicId,
        mediaKind: mediaAssets.kind,
        mediaStatus: mediaAssets.status,
        mediaOriginalRelPath: mediaAssets.originalRelPath,
      })
      .from(testimonials)
      .leftJoin(mediaAssets, eq(testimonials.profileMediaId, mediaAssets.id))
      .where(eq(testimonials.isActive, true))
      .orderBy(asc(testimonials.displayOrder), asc(testimonials.id));

    const items: PublicTestimonial[] = rows.map((row, idx) => {
      const hasValidImage =
        row.mediaPublicId != null &&
        row.mediaKind === "image" &&
        row.mediaStatus === "ready" &&
        imageFileExistsSafe(row.mediaOriginalRelPath);

      const widthVariant: "standard" | "wide" =
        row.reviewText.length > 125 || idx % 3 === 0 ? "wide" : "standard";

      return {
        id: row.id,
        reviewerName: row.reviewerName,
        reviewerRole: row.reviewerRole,
        companyName: row.companyName,
        reviewText: row.reviewText,
        category: row.category,
        rating: Math.max(1, Math.min(5, Number(row.rating) || 5)),
        profileImageUrl: hasValidImage
          ? `/api/media/${row.mediaPublicId}?variant=original`
          : null,
        marqueeRow: row.marqueeRow,
        displayOrder: row.displayOrder,
        isFeatured: Boolean(row.isFeatured),
        isPlaceholder: Boolean(row.isPlaceholder),
        // Never display placeholder entries as verified real clients
        isVerified: Boolean(row.isVerified) && !Boolean(row.isPlaceholder),
        widthVariant,
      };
    });

    return {
      totalPublished: items.length,
      items,
      rows: distributeTestimonialsIntoRows(items),
    };
  } catch (err) {
    console.error("[cms/publicTestimonials] Falling back to static data:", err);
    return buildStaticFallbackPayload();
  }
}

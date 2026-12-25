import { and, asc, eq, like, or, sql } from "drizzle-orm";
import {
  getDb,
  mediaAssets,
  testimonialCategoryValues,
  testimonialRowValues,
  testimonials,
  type TestimonialCategory,
  type TestimonialMarqueeRow,
} from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { revalidatePublicTestimonials } from "@/server/cms/revalidate";
import {
  createTestimonialSchema,
  fetchEnrichedTestimonialById,
  validateProfileMediaAsset,
} from "@/server/testimonials/validation";
import {
  apiError,
  apiJson,
  buildPaginationMeta,
  escapeLikePattern,
  handleApiError,
  parsePaginationParams,
  readJsonBody,
  requireAuthorizedAdmin,
} from "@/server/http/api";

export async function GET(request: Request) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim().slice(0, 120) ?? "";
  const categoryParam = url.searchParams.get("category")?.trim() ?? "";
  const statusParam = url.searchParams.get("status")?.trim() ?? "";
  const rowParam = url.searchParams.get("row")?.trim() ?? "";
  const pagination = parsePaginationParams(url, {
    defaultLimit: 200,
    maxLimit: 500,
  });

  const conditions = [];

  if (query) {
    const pattern = `%${escapeLikePattern(query)}%`;
    conditions.push(
      or(
        like(testimonials.reviewerName, pattern),
        like(testimonials.reviewerRole, pattern),
        like(testimonials.companyName, pattern),
        like(testimonials.reviewText, pattern),
      ),
    );
  }

  if (
    categoryParam &&
    (testimonialCategoryValues as readonly string[]).includes(categoryParam)
  ) {
    conditions.push(
      eq(testimonials.category, categoryParam as TestimonialCategory),
    );
  }

  if (statusParam === "published") {
    conditions.push(eq(testimonials.isActive, true));
  } else if (statusParam === "hidden") {
    conditions.push(eq(testimonials.isActive, false));
  }

  if (
    rowParam &&
    (testimonialRowValues as readonly string[]).includes(rowParam)
  ) {
    conditions.push(
      eq(testimonials.marqueeRow, rowParam as TestimonialMarqueeRow),
    );
  }

  try {
    const db = getDb();
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, filteredCountRows, aggRows, config] = await Promise.all([
      db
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
        .where(whereClause)
        .orderBy(asc(testimonials.displayOrder), asc(testimonials.id))
        .limit(pagination.limit)
        .offset(pagination.offset),
      db
        .select({ total: sql<number>`COUNT(*)` })
        .from(testimonials)
        .where(whereClause),
      db
        .select({
          total: sql<number>`COUNT(*)`,
          published: sql<number>`SUM(CASE WHEN ${testimonials.isActive} = 1 THEN 1 ELSE 0 END)`,
          hidden: sql<number>`SUM(CASE WHEN ${testimonials.isActive} = 0 THEN 1 ELSE 0 END)`,
          withProfileImage: sql<number>`SUM(CASE WHEN ${testimonials.profileMediaId} IS NOT NULL THEN 1 ELSE 0 END)`,
          placeholders: sql<number>`SUM(CASE WHEN ${testimonials.isPlaceholder} = 1 THEN 1 ELSE 0 END)`,
        })
        .from(testimonials),
      getCmsRuntimeConfig(db),
    ]);

    const agg = aggRows[0];
    const filteredTotal = Number(filteredCountRows[0]?.total ?? 0);

    const items = rows.map((row) => ({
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
    }));

    return apiJson({
      summary: {
        total: Number(agg?.total ?? 0),
        published: Number(agg?.published ?? 0),
        hidden: Number(agg?.hidden ?? 0),
        withProfileImage: Number(agg?.withProfileImage ?? 0),
        placeholders: Number(agg?.placeholders ?? 0),
      },
      items,
      pagination: buildPaginationMeta({
        page: pagination.page,
        limit: pagination.limit,
        total: filteredTotal,
      }),
      config: {
        maxUploadMb: config.maxUploadMb,
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/testimonials GET",
      err,
      "Failed to load testimonials.",
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const bodyRes = await readJsonBody(request, 64 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = createTestimonialSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return apiError(firstIssue?.message ?? "Invalid testimonial data.", 400, {
      code: "VALIDATION_ERROR",
    });
  }

  try {
    const db = getDb();
    const data = parsed.data;

    type CreateOutcome =
      | { kind: "error"; status: number; message: string }
      | { kind: "ok"; id: number };

    const outcome = await db.transaction<CreateOutcome>(async (tx) => {
      const mediaCheck = await validateProfileMediaAsset(
        tx,
        data.profileMediaId,
      );
      if (!mediaCheck.ok) {
        return {
          kind: "error",
          status: mediaCheck.status,
          message: mediaCheck.error,
        };
      }

      let orderValue = data.displayOrder;
      if (orderValue === undefined) {
        const [maxRow] = await tx
          .select({
            maxOrder: sql<number>`COALESCE(MAX(${testimonials.displayOrder}), 0)`,
          })
          .from(testimonials);
        orderValue = Number(maxRow?.maxOrder ?? 0) + 1;
      }

      // Never allow placeholder entries to be marked verified
      const safeVerified = data.isPlaceholder
        ? false
        : Boolean(data.isVerified);

      const [inserted] = await tx.insert(testimonials).values({
        reviewerName: data.reviewerName,
        reviewerRole: data.reviewerRole,
        companyName: data.companyName,
        reviewText: data.reviewText,
        category: data.category,
        rating: data.rating,
        profileMediaId: data.profileMediaId ?? null,
        marqueeRow: data.marqueeRow,
        displayOrder: orderValue,
        isActive: data.isActive,
        isFeatured: data.isFeatured,
        isPlaceholder: data.isPlaceholder,
        isVerified: safeVerified,
        createdBy: session.user.id,
        updatedBy: session.user.id,
      });

      return { kind: "ok", id: Number(inserted.insertId) };
    });

    if (outcome.kind === "error") {
      return apiError(outcome.message, outcome.status);
    }

    await revalidatePublicTestimonials();
    const created = await fetchEnrichedTestimonialById(db, outcome.id);

    return apiJson({ testimonial: created }, 201);
  } catch (err) {
    return handleApiError(
      "api/admin/testimonials POST",
      err,
      "Failed to create testimonial.",
    );
  }
}

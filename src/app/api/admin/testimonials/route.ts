import { NextResponse } from "next/server";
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
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { revalidatePublicTestimonials } from "@/server/cms/revalidate";
import {
  createTestimonialSchema,
  fetchEnrichedTestimonialById,
  validateProfileMediaAsset,
} from "@/server/testimonials/validation";

export async function GET(request: Request) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() ?? "";
  const categoryParam = url.searchParams.get("category")?.trim() ?? "";
  const statusParam = url.searchParams.get("status")?.trim() ?? "";
  const rowParam = url.searchParams.get("row")?.trim() ?? "";

  const conditions = [];

  if (query) {
    const pattern = `%${query}%`;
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

    const [rows, aggRows, config] = await Promise.all([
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
        .orderBy(asc(testimonials.displayOrder), asc(testimonials.id)),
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

    return NextResponse.json(
      {
        summary: {
          total: Number(agg?.total ?? 0),
          published: Number(agg?.published ?? 0),
          hidden: Number(agg?.hidden ?? 0),
          withProfileImage: Number(agg?.withProfileImage ?? 0),
          placeholders: Number(agg?.placeholders ?? 0),
        },
        items,
        config: {
          maxUploadMb: config.maxUploadMb,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/testimonials] GET error:", err);
    return NextResponse.json(
      { error: "Failed to load testimonials." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function POST(request: Request) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = createTestimonialSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Invalid testimonial data." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const data = parsed.data;

    const mediaCheck = await validateProfileMediaAsset(db, data.profileMediaId);
    if (!mediaCheck.ok) {
      return NextResponse.json(
        { error: mediaCheck.error },
        { status: mediaCheck.status, headers: { "Cache-Control": "no-store" } },
      );
    }

    let orderValue = data.displayOrder;
    if (orderValue === undefined) {
      const [maxRow] = await db
        .select({
          maxOrder: sql<number>`COALESCE(MAX(${testimonials.displayOrder}), 0)`,
        })
        .from(testimonials);
      orderValue = Number(maxRow?.maxOrder ?? 0) + 1;
    }

    // Never allow placeholder entries to be marked verified
    const safeVerified = data.isPlaceholder ? false : Boolean(data.isVerified);

    const [inserted] = await db.insert(testimonials).values({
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

    const newId = Number(inserted.insertId);
    await revalidatePublicTestimonials();

    const created = await fetchEnrichedTestimonialById(db, newId);

    return NextResponse.json(
      { testimonial: created },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/testimonials] POST error:", err);
    return NextResponse.json(
      { error: "Failed to create testimonial." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

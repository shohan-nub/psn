import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, testimonials } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { revalidatePublicTestimonials } from "@/server/cms/revalidate";
import {
  fetchEnrichedTestimonialById,
  updateTestimonialSchema,
  validateProfileMediaAsset,
} from "@/server/testimonials/validation";

function parseId(raw: string): number | null {
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num <= 0 || String(num) !== raw) return null;
  return num;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "Invalid testimonial id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const db = getDb();
  const item = await fetchEnrichedTestimonialById(db, id);
  if (!item) {
    return NextResponse.json(
      { error: "Testimonial not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { testimonial: item },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "Invalid testimonial id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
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

  const parsed = updateTestimonialSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Invalid testimonial update." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Testimonial not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const data = parsed.data;

    if (data.profileMediaId !== undefined) {
      const mediaCheck = await validateProfileMediaAsset(
        db,
        data.profileMediaId,
      );
      if (!mediaCheck.ok) {
        return NextResponse.json(
          { error: mediaCheck.error },
          {
            status: mediaCheck.status,
            headers: { "Cache-Control": "no-store" },
          },
        );
      }
    }

    const nextIsPlaceholder =
      data.isPlaceholder !== undefined
        ? data.isPlaceholder
        : existing.isPlaceholder;

    const nextIsVerified = nextIsPlaceholder
      ? false
      : data.isVerified !== undefined
        ? data.isVerified
        : existing.isVerified;

    const updates: Partial<typeof testimonials.$inferInsert> = {
      updatedBy: session.user.id,
      isPlaceholder: nextIsPlaceholder,
      isVerified: nextIsVerified,
    };

    if (data.reviewerName !== undefined) {
      updates.reviewerName = data.reviewerName;
    }
    if (data.reviewerRole !== undefined) {
      updates.reviewerRole = data.reviewerRole;
    }
    if (data.companyName !== undefined) {
      updates.companyName = data.companyName;
    }
    if (data.reviewText !== undefined) {
      updates.reviewText = data.reviewText;
    }
    if (data.category !== undefined) {
      updates.category = data.category;
    }
    if (data.rating !== undefined) {
      updates.rating = data.rating;
    }
    if (data.profileMediaId !== undefined) {
      updates.profileMediaId = data.profileMediaId;
    }
    if (data.marqueeRow !== undefined) {
      updates.marqueeRow = data.marqueeRow;
    }
    if (data.displayOrder !== undefined) {
      updates.displayOrder = data.displayOrder;
    }
    if (data.isActive !== undefined) {
      updates.isActive = data.isActive;
    }
    if (data.isFeatured !== undefined) {
      updates.isFeatured = data.isFeatured;
    }

    await db.update(testimonials).set(updates).where(eq(testimonials.id, id));
    await revalidatePublicTestimonials();

    const updated = await fetchEnrichedTestimonialById(db, id);
    return NextResponse.json(
      { testimonial: updated },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/testimonials/[id]] PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update testimonial." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id: rawId } = await context.params;
  const id = parseId(rawId);
  if (!id) {
    return NextResponse.json(
      { error: "Invalid testimonial id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [existing] = await db
      .select({ id: testimonials.id })
      .from(testimonials)
      .where(eq(testimonials.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Testimonial not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    // Deletes only the testimonial row; profile media asset remains safely in Media Library.
    await db.delete(testimonials).where(eq(testimonials.id, id));
    await revalidatePublicTestimonials();

    return NextResponse.json(
      { ok: true, deletedId: id },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/testimonials/[id]] DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete testimonial." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

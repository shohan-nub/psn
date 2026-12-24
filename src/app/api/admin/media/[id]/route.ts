import { NextResponse } from "next/server";
import { desc, eq, or } from "drizzle-orm";
import {
  getDb,
  mediaAssets,
  mediaProcessingJobs,
  mediaSlots,
  testimonials,
} from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { safeDeleteStoredFile } from "@/server/media/storage";
import { revalidatePublicCms } from "@/server/cms/revalidate";

function parseAssetId(raw: string): number | null {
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
  const assetId = parseAssetId(rawId);
  if (!assetId) {
    return NextResponse.json(
      { error: "Invalid asset id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const db = getDb();
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, assetId))
    .limit(1);

  if (!asset) {
    return NextResponse.json(
      { error: "Media asset not found." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const [jobs, slots] = await Promise.all([
    db
      .select()
      .from(mediaProcessingJobs)
      .where(eq(mediaProcessingJobs.assetId, assetId))
      .orderBy(desc(mediaProcessingJobs.id))
      .limit(10),
    db
      .select({
        id: mediaSlots.id,
        sectionKey: mediaSlots.sectionKey,
        sectionLabel: mediaSlots.sectionLabel,
        slotKey: mediaSlots.slotKey,
        slotLabel: mediaSlots.slotLabel,
      })
      .from(mediaSlots)
      .where(eq(mediaSlots.assetId, assetId)),
  ]);

  return NextResponse.json(
    { asset, jobs, assignedSlots: slots },
    { headers: { "Cache-Control": "no-store" } },
  );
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
  const assetId = parseAssetId(rawId);
  if (!assetId) {
    return NextResponse.json(
      { error: "Invalid asset id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, assetId))
      .limit(1);

    if (!asset) {
      return NextResponse.json(
        { error: "Media asset not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    // Protect assets currently assigned to website slots OR acting as a slot's default fallback
    const referencedSlots = await db
      .select({
        id: mediaSlots.id,
        sectionLabel: mediaSlots.sectionLabel,
        slotLabel: mediaSlots.slotLabel,
        assetId: mediaSlots.assetId,
        defaultAssetId: mediaSlots.defaultAssetId,
      })
      .from(mediaSlots)
      .where(
        or(
          eq(mediaSlots.assetId, assetId),
          eq(mediaSlots.defaultAssetId, assetId),
        ),
      );

    const activeRefs = referencedSlots.filter((s) => s.assetId === assetId);
    const defaultRefs = referencedSlots.filter(
      (s) => s.defaultAssetId === assetId,
    );

    if (defaultRefs.length > 0) {
      const names = defaultRefs
        .slice(0, 3)
        .map((s) => `${s.sectionLabel} · ${s.slotLabel}`)
        .join(", ");
      return NextResponse.json(
        {
          error: `This asset is the protected website default fallback for ${defaultRefs.length} slot(s) (${names}${defaultRefs.length > 3 ? ", …" : ""}) and cannot be deleted.`,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (activeRefs.length > 0) {
      const names = activeRefs
        .slice(0, 3)
        .map((s) => `${s.sectionLabel} · ${s.slotLabel}`)
        .join(", ");
      return NextResponse.json(
        {
          error: `This asset is currently assigned to ${activeRefs.length} active website slot(s) (${names}${activeRefs.length > 3 ? ", …" : ""}). Unassign or replace those slots before deleting.`,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    // Protect images referenced as reviewer profile pictures on testimonials
    const referencedTestimonials = await db
      .select({
        id: testimonials.id,
        reviewerName: testimonials.reviewerName,
      })
      .from(testimonials)
      .where(eq(testimonials.profileMediaId, assetId));

    if (referencedTestimonials.length > 0) {
      const names = referencedTestimonials
        .slice(0, 3)
        .map((t) => t.reviewerName)
        .join(", ");
      return NextResponse.json(
        {
          error: `This image is currently used as a profile photo on ${referencedTestimonials.length} testimonial(s) (${names}${referencedTestimonials.length > 3 ? ", …" : ""}). Remove or change those profile photos in Testimonials before deleting.`,
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    await db.delete(mediaAssets).where(eq(mediaAssets.id, assetId));

    await Promise.all([
      safeDeleteStoredFile(asset.originalRelPath),
      safeDeleteStoredFile(asset.processedRelPath),
      safeDeleteStoredFile(asset.posterRelPath),
    ]);

    await revalidatePublicCms();

    return NextResponse.json(
      { ok: true, deletedId: assetId },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/media/[id]] DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete media asset." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

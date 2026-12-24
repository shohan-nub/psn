import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { revalidatePublicCms } from "@/server/cms/revalidate";

const assignSchema = z.object({
  assetId: z.number().int().positive(),
});

function parseSlotId(raw: string): number | null {
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num <= 0 || String(num) !== raw) return null;
  return num;
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slotId: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { slotId: rawId } = await context.params;
  const slotId = parseSlotId(rawId);
  if (!slotId) {
    return NextResponse.json(
      { error: "Invalid media slot id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = assignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "A valid assetId is required." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [[slot], [asset]] = await Promise.all([
      db
        .select()
        .from(mediaSlots)
        .where(eq(mediaSlots.id, slotId))
        .limit(1),
      db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, parsed.data.assetId))
        .limit(1),
    ]);

    if (!slot) {
      return NextResponse.json(
        { error: "Media slot not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (!asset) {
      return NextResponse.json(
        { error: "Selected media asset not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const acceptedMediaTypes =
      slot.acceptedKind === "any"
        ? (["image", "video"] as const)
        : ([slot.acceptedKind] as const);

    if (!(acceptedMediaTypes as readonly string[]).includes(asset.kind)) {
      return NextResponse.json(
        {
          error: `"${slot.slotLabel}" only accepts ${acceptedMediaTypes.join(" or ")} files.`,
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (asset.kind === "video" && asset.status === "failed") {
      return NextResponse.json(
        {
          error:
            "This video failed FFmpeg processing. Retry processing or upload another file before assigning.",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (
      asset.kind === "video" &&
      (asset.status === "uploaded" || asset.status === "processing")
    ) {
      return NextResponse.json(
        {
          error:
            "Video is still processing with FFmpeg. Please wait until processing finishes before publishing.",
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    await db
      .update(mediaSlots)
      .set({
        assetId: asset.id,
        updatedBy: session.user.id,
      })
      .where(eq(mediaSlots.id, slotId));

    await revalidatePublicCms();

    return NextResponse.json(
      { ok: true, slotId, assetId: asset.id },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/sections/slots/[slotId]] PUT error:", err);
    return NextResponse.json(
      { error: "Failed to assign media to slot." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ slotId: string }> },
) {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { slotId: rawId } = await context.params;
  const slotId = parseSlotId(rawId);
  if (!slotId) {
    return NextResponse.json(
      { error: "Invalid media slot id." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [slot] = await db
      .select({ id: mediaSlots.id })
      .from(mediaSlots)
      .where(eq(mediaSlots.id, slotId))
      .limit(1);

    if (!slot) {
      return NextResponse.json(
        { error: "Media slot not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    await db
      .update(mediaSlots)
      .set({
        assetId: null,
        updatedBy: session.user.id,
      })
      .where(eq(mediaSlots.id, slotId));

    await revalidatePublicCms();

    return NextResponse.json(
      { ok: true, slotId, assetId: null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/sections/slots/[slotId]] DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to clear media slot assignment." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

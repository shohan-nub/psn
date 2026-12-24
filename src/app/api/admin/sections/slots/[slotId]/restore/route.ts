import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, mediaSlots } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { revalidatePublicCms } from "@/server/cms/revalidate";

function parseSlotId(raw: string): number | null {
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num <= 0 || String(num) !== raw) return null;
  return num;
}

/**
 * Restores a media slot back to its original website default (`default_asset_id`,
 * or `null` for slots whose default visual is the original WebGL/editorial surface).
 * Never deletes custom uploaded media from the Media Library.
 */
export async function POST(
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
      .select({
        id: mediaSlots.id,
        defaultAssetId: mediaSlots.defaultAssetId,
      })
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
        assetId: slot.defaultAssetId ?? null,
        updatedBy: session.user.id,
      })
      .where(eq(mediaSlots.id, slotId));

    await revalidatePublicCms();

    return NextResponse.json(
      {
        ok: true,
        slotId,
        restoredAssetId: slot.defaultAssetId ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/sections/slots/[slotId]/restore] POST error:", err);
    return NextResponse.json(
      { error: "Failed to restore default slot media." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

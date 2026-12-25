import { eq } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots } from "@/db";
import { revalidatePublicCms } from "@/server/cms/revalidate";
import {
  apiError,
  apiJson,
  handleApiError,
  parsePositiveIntId,
  requireAuthorizedAdmin,
} from "@/server/http/api";

/**
 * Restores a media slot back to its original website default (`default_asset_id`,
 * or `null` for slots whose default visual is the original WebGL/editorial surface).
 * Never deletes custom uploaded media from the Media Library.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ slotId: string }> },
) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const { slotId: rawId } = await context.params;
  const slotId = parsePositiveIntId(rawId);
  if (!slotId) {
    return apiError("Invalid media slot id.", 400, { code: "INVALID_ID" });
  }

  try {
    const db = getDb();

    const outcome = await db.transaction(async (tx) => {
      const [slot] = await tx
        .select({
          id: mediaSlots.id,
          defaultAssetId: mediaSlots.defaultAssetId,
        })
        .from(mediaSlots)
        .where(eq(mediaSlots.id, slotId))
        .for("update")
        .limit(1);

      if (!slot) {
        return { found: false as const, restoredAssetId: null };
      }

      let restoredAssetId: number | null = slot.defaultAssetId ?? null;
      if (restoredAssetId !== null) {
        const [defAsset] = await tx
          .select({ id: mediaAssets.id })
          .from(mediaAssets)
          .where(eq(mediaAssets.id, restoredAssetId))
          .limit(1);
        if (!defAsset) {
          restoredAssetId = null;
        }
      }

      await tx
        .update(mediaSlots)
        .set({
          assetId: restoredAssetId,
          updatedBy: session.user.id,
        })
        .where(eq(mediaSlots.id, slotId));

      return { found: true as const, restoredAssetId };
    });

    if (!outcome.found) {
      return apiError("Media slot not found.", 404);
    }

    await revalidatePublicCms();
    return apiJson({
      ok: true,
      slotId,
      restoredAssetId: outcome.restoredAssetId,
    });
  } catch (err) {
    return handleApiError(
      "api/admin/sections/slots/[slotId]/restore",
      err,
      "Failed to restore default slot media.",
    );
  }
}

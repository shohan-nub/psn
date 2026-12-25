import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, mediaAssets, mediaSlots } from "@/db";
import { revalidatePublicCms } from "@/server/cms/revalidate";
import {
  apiError,
  apiJson,
  handleApiError,
  parsePositiveIntId,
  readJsonBody,
  requireAuthorizedAdmin,
} from "@/server/http/api";

const assignSchema = z.object({
  assetId: z.number().int().positive(),
});

export async function PUT(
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

  const bodyRes = await readJsonBody(request, 16 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = assignSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return apiError("A valid assetId is required.", 400, {
      code: "VALIDATION_ERROR",
    });
  }

  try {
    const db = getDb();

    type AssignOutcome =
      | { kind: "error"; status: number; code: string; message: string }
      | { kind: "ok"; assetId: number };

    const outcome = await db.transaction<AssignOutcome>(async (tx) => {
      const [slot] = await tx
        .select()
        .from(mediaSlots)
        .where(eq(mediaSlots.id, slotId))
        .for("update")
        .limit(1);

      if (!slot) {
        return {
          kind: "error",
          status: 404,
          code: "NOT_FOUND",
          message: "Media slot not found.",
        };
      }

      const [asset] = await tx
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, parsed.data.assetId))
        .for("update")
        .limit(1);

      if (!asset) {
        return {
          kind: "error",
          status: 404,
          code: "NOT_FOUND",
          message: "Selected media asset not found.",
        };
      }

      const acceptedMediaTypes =
        slot.acceptedKind === "any"
          ? (["image", "video"] as const)
          : ([slot.acceptedKind] as const);

      if (!(acceptedMediaTypes as readonly string[]).includes(asset.kind)) {
        return {
          kind: "error",
          status: 400,
          code: "INCOMPATIBLE_MEDIA_TYPE",
          message: `"${slot.slotLabel}" only accepts ${acceptedMediaTypes.join(" or ")} files.`,
        };
      }

      if (asset.kind === "video" && asset.status === "failed") {
        return {
          kind: "error",
          status: 400,
          code: "ASSET_FAILED",
          message:
            "This video failed FFmpeg processing. Retry processing or upload another file before assigning.",
        };
      }

      if (asset.status !== "ready") {
        return {
          kind: "error",
          status: 409,
          code: "ASSET_NOT_READY",
          message:
            asset.kind === "video"
              ? "Video is still processing with FFmpeg. Please wait until processing finishes before publishing."
              : "Selected media asset is not ready to publish.",
        };
      }

      await tx
        .update(mediaSlots)
        .set({
          assetId: asset.id,
          updatedBy: session.user.id,
        })
        .where(eq(mediaSlots.id, slotId));

      return { kind: "ok", assetId: asset.id };
    });

    if (outcome.kind === "error") {
      return apiError(outcome.message, outcome.status, { code: outcome.code });
    }

    await revalidatePublicCms();
    return apiJson({ ok: true, slotId, assetId: outcome.assetId });
  } catch (err) {
    return handleApiError(
      "api/admin/sections/slots/[slotId] PUT",
      err,
      "Failed to assign media to slot.",
    );
  }
}

export async function DELETE(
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
    const found = await db.transaction(async (tx) => {
      const [slot] = await tx
        .select({ id: mediaSlots.id })
        .from(mediaSlots)
        .where(eq(mediaSlots.id, slotId))
        .for("update")
        .limit(1);

      if (!slot) return false;

      await tx
        .update(mediaSlots)
        .set({
          assetId: null,
          updatedBy: session.user.id,
        })
        .where(eq(mediaSlots.id, slotId));

      return true;
    });

    if (!found) {
      return apiError("Media slot not found.", 404);
    }

    await revalidatePublicCms();
    return apiJson({ ok: true, slotId, assetId: null });
  } catch (err) {
    return handleApiError(
      "api/admin/sections/slots/[slotId] DELETE",
      err,
      "Failed to clear media slot assignment.",
    );
  }
}

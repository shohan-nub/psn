import { z } from "zod";
import { getDb } from "@/db";
import {
  getCmsRuntimeConfig,
  upsertCmsSetting,
} from "@/server/settings/config";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  requireAuthorizedAdmin,
} from "@/server/http/api";

const mediaConfigSchema = z.object({
  maxUploadMb: z.number().int().min(10).max(2048),
  maxVideoClipSeconds: z.number().int().min(3).max(60),
});

export async function PATCH(request: Request) {
  const auth = await requireAuthorizedAdmin(request);
  if (!auth.ok) return auth.response;

  const { session } = auth;
  const bodyRes = await readJsonBody(request, 16 * 1024);
  if (!bodyRes.ok) return bodyRes.response;

  const parsed = mediaConfigSchema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return apiError(
      "Upload limit must be 10–2048 MB and video clip duration must be 3–60 seconds.",
      400,
      { code: "VALIDATION_ERROR" },
    );
  }

  try {
    const db = getDb();
    await db.transaction(async (tx) => {
      await upsertCmsSetting(
        tx,
        "max_upload_mb",
        String(parsed.data.maxUploadMb),
        session.user.id,
      );
      await upsertCmsSetting(
        tx,
        "max_video_clip_seconds",
        String(parsed.data.maxVideoClipSeconds),
        session.user.id,
      );
    });

    const updated = await getCmsRuntimeConfig(db);

    return apiJson({
      ok: true,
      mediaConfig: {
        maxUploadMb: updated.maxUploadMb,
        maxVideoClipSeconds: updated.maxVideoClipSeconds,
      },
    });
  } catch (err) {
    return handleApiError(
      "api/admin/settings/media",
      err,
      "Failed to save media configuration.",
    );
  }
}

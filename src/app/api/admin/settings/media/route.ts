import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import {
  getCmsRuntimeConfig,
  upsertCmsSetting,
} from "@/server/settings/config";

const mediaConfigSchema = z.object({
  maxUploadMb: z.number().int().min(10).max(2048),
  maxVideoClipSeconds: z.number().int().min(3).max(60),
});

export async function PATCH(request: Request) {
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
      { error: "Invalid JSON body." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsed = mediaConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          "Upload limit must be 10–2048 MB and video clip duration must be 3–60 seconds.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    await Promise.all([
      upsertCmsSetting(
        db,
        "max_upload_mb",
        String(parsed.data.maxUploadMb),
        session.user.id,
      ),
      upsertCmsSetting(
        db,
        "max_video_clip_seconds",
        String(parsed.data.maxVideoClipSeconds),
        session.user.id,
      ),
    ]);

    const updated = await getCmsRuntimeConfig(db);

    return NextResponse.json(
      {
        ok: true,
        mediaConfig: {
          maxUploadMb: updated.maxUploadMb,
          maxVideoClipSeconds: updated.maxVideoClipSeconds,
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/settings/media] PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to save media configuration." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

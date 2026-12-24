import { NextResponse } from "next/server";
import { checkDatabaseHealth, getDb } from "@/db";
import { requireAdminApi } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { getFfmpegDiagnostics } from "@/server/media/ffmpeg";

export async function GET() {
  const session = await requireAdminApi();
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const db = getDb();
    const [config, dbHealth, ffmpeg] = await Promise.all([
      getCmsRuntimeConfig(db),
      checkDatabaseHealth(),
      getFfmpegDiagnostics(),
    ]);

    return NextResponse.json(
      {
        profile: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          role: session.user.role,
          lastLoginAt: session.user.lastLoginAt,
          createdAt: session.user.createdAt,
        },
        mediaConfig: {
          maxUploadMb: config.maxUploadMb,
          maxVideoClipSeconds: config.maxVideoClipSeconds,
          acceptedImageExtensions: config.acceptedImageExtensions,
          acceptedVideoExtensions: config.acceptedVideoExtensions,
        },
        storage: {
          root: config.storageRoot,
          subdirectories: ["originals", "processed", "posters", "tmp"],
        },
        database: dbHealth,
        ffmpeg,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/settings] GET error:", err);
    return NextResponse.json(
      { error: "Failed to load admin settings." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

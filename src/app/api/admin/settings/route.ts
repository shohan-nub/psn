import { checkDatabaseHealth, getDb } from "@/db";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  getFfmpegDiagnostics,
  toSafeFfmpegDiagnostics,
} from "@/server/media/ffmpeg";
import { STORAGE_SUBDIRS } from "@/server/media/storage";
import {
  apiJson,
  handleApiError,
  requireAuthorizedAdmin,
} from "@/server/http/api";

export async function GET(request: Request) {
  const auth = await requireAuthorizedAdmin(request, { checkOrigin: false });
  if (!auth.ok) return auth.response;

  const { session } = auth;

  try {
    const db = getDb();
    const [config, dbHealth, ffmpeg] = await Promise.all([
      getCmsRuntimeConfig(db),
      checkDatabaseHealth(),
      getFfmpegDiagnostics(),
    ]);

    return apiJson({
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
        root: "Managed Local Volume (storage/media)",
        subdirectories: STORAGE_SUBDIRS,
      },
      database: dbHealth,
      ffmpeg: toSafeFfmpegDiagnostics(ffmpeg),
    });
  } catch (err) {
    return handleApiError(
      "api/admin/settings",
      err,
      "Failed to load admin settings.",
    );
  }
}

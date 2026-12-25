import { Suspense } from "react";
import { connection } from "next/server";
import { checkDatabaseHealth, getDb } from "@/db";
import { requireAdminPage } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import {
  getFfmpegDiagnostics,
  toSafeFfmpegDiagnostics,
} from "@/server/media/ffmpeg";
import { STORAGE_SUBDIRS } from "@/server/media/storage";
import { SettingsClient } from "@/components/admin/SettingsClient";

async function SettingsLoader() {
  await connection();
  const session = await requireAdminPage();
  const db = getDb();

  const [config, dbHealth, ffmpeg] = await Promise.all([
    getCmsRuntimeConfig(db),
    checkDatabaseHealth(),
    getFfmpegDiagnostics(),
  ]);

  return (
    <SettingsClient
      initial={{
        profile: {
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
          role: session.user.role,
          lastLoginAt: session.user.lastLoginAt
            ? session.user.lastLoginAt.toISOString()
            : null,
          createdAt: session.user.createdAt.toISOString(),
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
      }}
    />
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-10 w-44 animate-pulse rounded-xl bg-white/60" />
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="h-72 animate-pulse rounded-[28px] bg-white/60" />
            <div className="h-72 animate-pulse rounded-[28px] bg-white/60" />
          </div>
        </div>
      }
    >
      <SettingsLoader />
    </Suspense>
  );
}

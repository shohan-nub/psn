import { Suspense } from "react";
import { connection } from "next/server";
import { getDb } from "@/db";
import { requireAdminPage } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { MediaLibraryClient } from "@/components/admin/MediaLibraryClient";

async function MediaLibraryLoader() {
  await connection();
  await requireAdminPage();
  const config = await getCmsRuntimeConfig(getDb());

  return (
    <MediaLibraryClient
      initialMaxUploadMb={config.maxUploadMb}
      initialMaxClipSeconds={config.maxVideoClipSeconds}
    />
  );
}

export default function AdminMediaPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-10 w-56 animate-pulse rounded-xl bg-white/60" />
          <div className="h-32 animate-pulse rounded-[26px] bg-white/60" />
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-[26px] bg-white/60"
              />
            ))}
          </div>
        </div>
      }
    >
      <MediaLibraryLoader />
    </Suspense>
  );
}

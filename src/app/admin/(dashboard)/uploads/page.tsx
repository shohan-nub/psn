import { Suspense } from "react";
import { connection } from "next/server";
import { getDb } from "@/db";
import { requireAdminPage } from "@/server/auth/session";
import { getCmsRuntimeConfig } from "@/server/settings/config";
import { UploadsClient } from "@/components/admin/UploadsClient";

async function UploadsLoader() {
  await connection();
  await requireAdminPage();
  const config = await getCmsRuntimeConfig(getDb());

  return (
    <UploadsClient
      initialMaxUploadMb={config.maxUploadMb}
      initialMaxClipSeconds={config.maxVideoClipSeconds}
      storageRoot="Managed Local Volume (storage/media)"
    />
  );
}

export default function AdminUploadsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-white/60" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-[24px] bg-white/60"
              />
            ))}
          </div>
          <div className="h-48 animate-pulse rounded-[28px] bg-white/60" />
        </div>
      }
    >
      <UploadsLoader />
    </Suspense>
  );
}

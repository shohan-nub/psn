import { Suspense } from "react";
import type { Metadata } from "next";
import "../admin.css";
import { checkDatabaseHealth } from "@/db";
import { requireAdminPage } from "@/server/auth/session";
import { checkStorageHealth } from "@/server/media/storage";
import { getFfmpegDiagnostics } from "@/server/media/ffmpeg";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Admin Panel — PSN Studio",
  robots: { index: false, follow: false },
};

function AdminShellFallback() {
  return (
    <div className="psn-admin-canvas min-h-screen px-3.5 py-4 sm:px-5 lg:px-6">
      <div className="mx-auto flex max-w-[1480px] gap-5">
        <div className="hidden h-[calc(100vh-2.5rem)] w-[66px] animate-pulse rounded-[22px] bg-white/55 md:block" />
        <div className="min-w-0 flex-1 space-y-5">
          <div className="h-14 animate-pulse rounded-[18px] bg-white/55" />
          <div className="h-12 w-64 animate-pulse rounded-2xl bg-white/55" />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-[20px] bg-white/55"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="h-88 animate-pulse rounded-[22px] bg-white/55 xl:col-span-7" />
            <div className="h-88 animate-pulse rounded-[22px] bg-white/55 xl:col-span-5" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function AuthenticatedAdminFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdminPage();
  const [dbHealth, storageHealth, ffmpeg] = await Promise.all([
    checkDatabaseHealth(),
    checkStorageHealth(),
    getFfmpegDiagnostics(),
  ]);

  return (
    <AdminShell
      user={session.user}
      status={{
        dbOk: dbHealth.ok,
        dbLatencyMs: dbHealth.latencyMs,
        storageOk: storageHealth.ok,
        ffmpegReady: ffmpeg.ready,
      }}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminShellFallback />}>
      <AuthenticatedAdminFrame>{children}</AuthenticatedAdminFrame>
    </Suspense>
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminPage } from "@/server/auth/session";
import { SectionManagerClient } from "@/components/admin/SectionManagerClient";

async function SectionsLoader() {
  await connection();
  await requireAdminPage();
  return <SectionManagerClient />;
}

export default function AdminSectionsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-white/60" />
          <div className="h-14 animate-pulse rounded-[22px] bg-white/60" />
          <div className="h-64 animate-pulse rounded-[28px] bg-white/60" />
        </div>
      }
    >
      <SectionsLoader />
    </Suspense>
  );
}

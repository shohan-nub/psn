import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdminPage } from "@/server/auth/session";
import { TestimonialsManagerClient } from "@/components/admin/TestimonialsManagerClient";

async function TestimonialsLoader() {
  await connection();
  await requireAdminPage();
  return <TestimonialsManagerClient />;
}

export default function AdminTestimonialsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-12 w-64 animate-pulse rounded-2xl bg-white/60" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-white/60"
              />
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-[22px] bg-white/60" />
        </div>
      }
    >
      <TestimonialsLoader />
    </Suspense>
  );
}

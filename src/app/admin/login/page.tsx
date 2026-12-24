import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import "../admin.css";
import { Logo } from "@/components/brand/Logo";
import { getAdminSession } from "@/server/auth/session";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = {
  title: "Admin Sign In — PSN Studio",
  robots: { index: false, follow: false },
};

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await connection();
  const session = await getAdminSession();
  if (session) {
    redirect("/admin");
  }

  const resolved = await searchParams;
  return <LoginForm nextPath={resolved.next} />;
}

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <div className="psn-admin-canvas min-h-screen overflow-x-clip selection:bg-[#B7FF00] selection:text-[#071607]">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Link
            href="/"
            className="psn-glass-panel inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#35495E] transition-colors hover:bg-white hover:text-[#182331]"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Back to PSN Studio</span>
          </Link>
          <span className="psn-glass-panel inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#35495E]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#2F6B00]" />
            <span>Protected CMS</span>
          </span>
        </div>

        {/* Centered Frosted Glass Login Panel */}
        <main className="mx-auto my-8 w-full max-w-[430px] min-w-0">
          <div className="psn-glass-panel rounded-[24px] p-6 sm:p-8">
            <div className="mb-6 flex flex-col items-start gap-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center rounded-xl bg-[#071607] px-3 py-1.5">
                  <Logo size="sm" className="h-[20px]" />
                </span>
                <span className="rounded-full bg-[#E8F6CE] px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[#1B3A06] uppercase">
                  Studio CMS
                </span>
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#182331]">
                  Welcome back
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-[#5A6A7C]">
                  Sign in to manage PSN Studio images, videos, and live website
                  media slots.
                </p>
              </div>
            </div>

            <Suspense
              fallback={
                <div className="space-y-3.5">
                  <div className="h-11 animate-pulse rounded-xl bg-white/70" />
                  <div className="h-11 animate-pulse rounded-xl bg-white/70" />
                  <div className="h-11 animate-pulse rounded-full bg-white/70" />
                </div>
              }
            >
              <LoginGate searchParams={searchParams} />
            </Suspense>

            <div className="mt-6 border-t border-[#182331]/8 pt-4 text-xs leading-relaxed text-[#788695]">
              Authorized PSN Studio administrators only. Accounts are
              provisioned securely via CLI.
            </div>
          </div>
        </main>

        <footer className="text-center text-xs text-[#788695]">
          PSN Studio Self-Hosted Media CMS
        </footer>
      </div>
    </div>
  );
}

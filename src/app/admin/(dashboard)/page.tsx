import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { desc, sql } from "drizzle-orm";
import {
  Activity,
  ArrowUpRight,
  ChevronRight,
  Film,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  ListChecks,
  UploadCloud,
} from "lucide-react";
import { getDb, mediaAssets, mediaSlots } from "@/db";
import { requireAdminPage } from "@/server/auth/session";
import {
  formatAdminDate,
  formatBytes,
  MEDIA_STATUS_STYLE,
} from "@/lib/admin-format";
import { cn } from "@/lib/cn";

async function OverviewContent() {
  await connection();
  const session = await requireAdminPage();

  const db = getDb();
  const [assetAggRows, slotAggRows, recentAssets, sectionRows] =
    await Promise.all([
      db
        .select({
          total: sql<number>`COUNT(*)`,
          images: sql<number>`SUM(CASE WHEN ${mediaAssets.kind} = 'image' THEN 1 ELSE 0 END)`,
          videos: sql<number>`SUM(CASE WHEN ${mediaAssets.kind} = 'video' THEN 1 ELSE 0 END)`,
          processing: sql<number>`SUM(CASE WHEN ${mediaAssets.status} IN ('uploaded', 'processing') THEN 1 ELSE 0 END)`,
          failed: sql<number>`SUM(CASE WHEN ${mediaAssets.status} = 'failed' THEN 1 ELSE 0 END)`,
          totalBytes: sql<number>`COALESCE(SUM(${mediaAssets.byteSize}), 0)`,
        })
        .from(mediaAssets),
      db
        .select({
          totalSlots: sql<number>`COUNT(*)`,
          activeSlots: sql<number>`SUM(CASE WHEN ${mediaSlots.assetId} IS NOT NULL THEN 1 ELSE 0 END)`,
        })
        .from(mediaSlots),
      db
        .select({
          id: mediaAssets.id,
          originalFilename: mediaAssets.originalFilename,
          kind: mediaAssets.kind,
          byteSize: mediaAssets.byteSize,
          status: mediaAssets.status,
          posterRelPath: mediaAssets.posterRelPath,
          createdAt: mediaAssets.createdAt,
        })
        .from(mediaAssets)
        .orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id))
        .limit(7),
      db
        .select({
          sectionKey: mediaSlots.sectionKey,
          sectionLabel: mediaSlots.sectionLabel,
          sectionOrder: mediaSlots.sectionOrder,
          totalSlots: sql<number>`COUNT(*)`,
          configuredSlots: sql<number>`SUM(CASE WHEN ${mediaSlots.assetId} IS NOT NULL THEN 1 ELSE 0 END)`,
        })
        .from(mediaSlots)
        .groupBy(
          mediaSlots.sectionKey,
          mediaSlots.sectionLabel,
          mediaSlots.sectionOrder,
        )
        .orderBy(mediaSlots.sectionOrder),
    ]);

  const assetStats = assetAggRows[0];
  const slotStats = slotAggRows[0];

  const totalAssets = Number(assetStats?.total ?? 0);
  const totalImages = Number(assetStats?.images ?? 0);
  const totalVideos = Number(assetStats?.videos ?? 0);
  const processingCount = Number(assetStats?.processing ?? 0);
  const failedCount = Number(assetStats?.failed ?? 0);
  const totalBytes = Number(assetStats?.totalBytes ?? 0);
  const totalSlots = Number(slotStats?.totalSlots ?? 0);
  const activeSlots = Number(slotStats?.activeSlots ?? 0);

  const firstName = session.user.name.trim().split(/\s+/)[0] || "Admin";

  const metricCards = [
    {
      label: "Total Assets",
      value: totalAssets,
      sublabel:
        totalBytes > 0
          ? `${formatBytes(totalBytes)} stored locally`
          : "No files uploaded yet",
      href: "/admin/media",
      icon: Layers,
      percent: totalAssets > 0 ? 100 : 0,
      accent: true,
    },
    {
      label: "Images",
      value: totalImages,
      sublabel:
        totalAssets > 0
          ? `${Math.round((totalImages / totalAssets) * 100)}% of library`
          : "JPG, PNG, WebP, AVIF",
      href: "/admin/media?kind=image",
      icon: ImageIcon,
      percent:
        totalAssets > 0 ? Math.round((totalImages / totalAssets) * 100) : 0,
      accent: false,
    },
    {
      label: "Videos",
      value: totalVideos,
      sublabel:
        totalAssets > 0
          ? `${Math.round((totalVideos / totalAssets) * 100)}% of library`
          : "MP4, MOV, WebM (10s web)",
      href: "/admin/media?kind=video",
      icon: Film,
      percent:
        totalAssets > 0 ? Math.round((totalVideos / totalAssets) * 100) : 0,
      accent: false,
    },
    {
      label: "Active Slots",
      value: activeSlots,
      suffix: `/ ${totalSlots}`,
      sublabel:
        totalSlots > 0
          ? `${Math.round((activeSlots / totalSlots) * 100)}% assigned live`
          : "No slots configured",
      href: "/admin/sections",
      icon: FolderKanban,
      percent: totalSlots > 0 ? Math.round((activeSlots / totalSlots) * 100) : 0,
      accent: false,
    },
    {
      label: "Processing Jobs",
      value: processingCount,
      sublabel:
        failedCount > 0
          ? `${failedCount} failed job${failedCount === 1 ? "" : "s"}`
          : processingCount > 0
            ? "FFmpeg active"
            : "Queue idle · Ready",
      href: "/admin/uploads",
      icon: Activity,
      percent:
        totalAssets > 0
          ? Math.round((processingCount / totalAssets) * 100)
          : 0,
      accent: processingCount > 0,
    },
  ];

  return (
    <div className="min-w-0 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#788695] uppercase">
            PSN Studio CMS · Overview
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-tight tracking-[-0.025em] text-[#182331] sm:text-[1.9rem]">
            Hi {firstName},{" "}
            <span className="font-normal text-[#5A6A7C]">
              have a productive day.
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/sections"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#182331]/10 bg-white/80 px-3.5 py-2 text-xs font-medium text-[#182331] transition-colors hover:bg-white"
          >
            <FolderKanban className="h-3.5 w-3.5 text-[#5A6A7C]" />
            <span>Manage Sections</span>
          </Link>

          <Link
            href="/admin/uploads"
            className="inline-flex items-center gap-2 rounded-full bg-[#071607] py-1.5 pr-4 pl-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7FF00] text-[#071607]">
              <UploadCloud className="h-3.5 w-3.5" />
            </span>
            <span>Upload Media</span>
          </Link>
        </div>
      </div>

      {/* Five Live MariaDB Metric Cards */}
      <section aria-label="CMS media metrics">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {metricCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="psn-glass-panel group flex min-w-0 flex-col justify-between rounded-[20px] p-4 transition-colors hover:bg-white/90"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="truncate text-xs font-medium text-[#647486]">
                    {card.label}
                  </span>
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors",
                      card.accent
                        ? "bg-[#071607] text-[#B7FF00]"
                        : "bg-[#EDF2F7] text-[#495B70] group-hover:bg-[#071607] group-hover:text-[#B7FF00]",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display text-2xl font-semibold tracking-tight text-[#182331] tabular-nums">
                    {card.value}
                  </span>
                  {"suffix" in card && card.suffix && (
                    <span className="text-xs font-medium text-[#788695] tabular-nums">
                      {card.suffix}
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE4EE]">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        card.accent ? "bg-[#071607]" : "bg-[#7BB800]",
                      )}
                      style={{
                        width: `${card.percent > 0 ? Math.max(10, card.percent) : 0}%`,
                      }}
                    />
                  </div>
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-[#788695]">
                      {card.sublabel}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8B98A8] transition-colors group-hover:text-[#071607]" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Main Two-Column Composition */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left (7 cols): Recent Media */}
        <section className="psn-glass-panel flex min-w-0 flex-col rounded-[22px] p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#182331]/8 pb-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="font-display text-base font-semibold text-[#182331]">
                Recent Media
              </h2>
              <span className="rounded-full bg-[#E6EDF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#4A5B70] tabular-nums">
                {totalAssets}
              </span>
            </div>
            <Link
              href="/admin/media"
              className="inline-flex items-center gap-1 rounded-full border border-[#182331]/10 bg-white/80 px-3 py-1.5 text-xs font-medium text-[#182331] transition-colors hover:bg-white"
            >
              <span>View All Media</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#5A6A7C]" />
            </Link>
          </div>

          {recentAssets.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#C5D2E0] bg-white/50 px-5 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#071607] text-[#B7FF00]">
                <UploadCloud className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#182331]">
                No media uploaded yet
              </h3>
              <p className="mt-1 max-w-xs text-xs text-[#788695]">
                Upload images or videos to populate the library and assign them
                to website sections.
              </p>
              <Link
                href="/admin/uploads"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#071607] px-4 py-2 text-xs font-semibold text-[#F4F5F0]"
              >
                <UploadCloud className="h-3.5 w-3.5 text-[#B7FF00]" />
                <span>Upload First Asset</span>
              </Link>
            </div>
          ) : (
            <div className="mt-2 divide-y divide-[#182331]/8">
              {recentAssets.map((asset) => {
                const statusMeta = MEDIA_STATUS_STYLE[asset.status];
                const thumbVariant =
                  asset.kind === "image"
                    ? "original"
                    : asset.posterRelPath
                      ? "poster"
                      : null;

                return (
                  <Link
                    key={asset.id}
                    href={`/admin/media?asset=${asset.id}`}
                    className="group -mx-2 flex min-w-0 items-center justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-white/75"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="relative h-11 w-14 shrink-0 overflow-hidden rounded-xl border border-[#182331]/10 bg-[#DCE4EE]">
                        {thumbVariant ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/admin/media/${asset.id}/file?variant=${thumbVariant}`}
                            alt={asset.originalFilename}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#5A6A7C]">
                            {asset.kind === "video" ? (
                              <Film className="h-4 w-4 text-[#071607]" />
                            ) : (
                              <ImageIcon className="h-4 w-4" />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          title={asset.originalFilename}
                          className="truncate text-sm font-medium text-[#182331] transition-colors group-hover:text-[#071607]"
                        >
                          {asset.originalFilename}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#788695]">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E6EDF4] px-2 py-0.5 text-[10px] font-semibold text-[#35495E] uppercase">
                            {asset.kind === "video" ? (
                              <Film className="h-2.5 w-2.5" />
                            ) : (
                              <ImageIcon className="h-2.5 w-2.5" />
                            )}
                            {asset.kind}
                          </span>
                          <span className="tabular-nums">
                            {formatBytes(asset.byteSize)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatAdminDate(asset.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                        statusMeta.badgeClass,
                      )}
                    >
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          statusMeta.dotClass,
                        )}
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Right (5 cols): Quick Actions + Website Sections */}
        <div className="flex min-w-0 flex-col gap-5 xl:col-span-5">
          {/* Quick Actions */}
          <section className="psn-glass-panel min-w-0 rounded-[22px] p-4 sm:p-5">
            <h2 className="font-display text-base font-semibold text-[#182331]">
              Quick Actions
            </h2>
            <p className="mt-0.5 text-xs text-[#788695]">
              Direct studio CMS workflows.
            </p>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
              <Link
                href="/admin/uploads"
                className="psn-glass-subtle group flex min-w-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 transition-colors hover:bg-white"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#071607] text-[#B7FF00]">
                    <UploadCloud className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#182331]">
                      Upload Media
                    </p>
                    <p className="truncate text-[11px] text-[#788695]">
                      Stream images or videos
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8B98A8] transition-colors group-hover:text-[#071607]" />
              </Link>

              <Link
                href="/admin/sections"
                className="psn-glass-subtle group flex min-w-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 transition-colors hover:bg-white"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#182331] shadow-xs">
                    <FolderKanban className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#182331]">
                      Manage Sections
                    </p>
                    <p className="truncate text-[11px] text-[#788695]">
                      Assign live website slots
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8B98A8] transition-colors group-hover:text-[#071607]" />
              </Link>

              <Link
                href="/admin/uploads#processing-queue"
                className="psn-glass-subtle group flex min-w-0 items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 transition-colors hover:bg-white"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#182331] shadow-xs">
                    <ListChecks className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#182331]">
                      Processing Queue
                    </p>
                    <p className="truncate text-[11px] text-[#788695]">
                      Inspect FFmpeg video jobs
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8B98A8] transition-colors group-hover:text-[#071607]" />
              </Link>
            </div>
          </section>

          {/* Website Sections */}
          <section className="psn-glass-panel flex min-w-0 flex-1 flex-col rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#182331]/8 pb-3.5">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-[#182331]">
                  Website Sections
                </h2>
                <p className="mt-0.5 text-xs text-[#788695]">
                  {activeSlots} of {totalSlots} slots assigned across{" "}
                  {sectionRows.length} sections
                </p>
              </div>
              <Link
                href="/admin/sections"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#182331]/10 bg-white/80 px-3 py-1.5 text-xs font-medium text-[#182331] transition-colors hover:bg-white"
              >
                <span>Open</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#5A6A7C]" />
              </Link>
            </div>

            <div className="mt-3 space-y-2">
              {sectionRows.map((section) => {
                const total = Number(section.totalSlots);
                const configured = Number(section.configuredSlots);
                const pct =
                  total > 0 ? Math.round((configured / total) * 100) : 0;

                return (
                  <Link
                    key={section.sectionKey}
                    href={`/admin/sections?section=${section.sectionKey}`}
                    className="psn-glass-subtle group flex min-w-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition-colors hover:bg-white"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[#182331]">
                          {section.sectionLabel}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                            configured > 0
                              ? "bg-[#E8F6CE] text-[#1B3A06]"
                              : "bg-white text-[#788695]",
                          )}
                        >
                          {configured} / {total}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white">
                        <div
                          className="h-full rounded-full bg-[#071607] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <ChevronRight className="h-4 w-4 shrink-0 text-[#8B98A8] transition-colors group-hover:text-[#071607]" />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-5">
          <div className="h-14 w-64 animate-pulse rounded-2xl bg-white/60" />
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 animate-pulse rounded-[20px] bg-white/60"
              />
            ))}
          </div>
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}

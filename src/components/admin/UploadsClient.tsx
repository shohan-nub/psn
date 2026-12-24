"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Film,
  HardDrive,
  Play,
  RefreshCw,
  UploadCloud,
  X,
} from "lucide-react";
import type { MediaStatus } from "@/db/schema";
import {
  formatAdminDateTime,
  formatBytes,
  formatDuration,
  MEDIA_STATUS_STYLE,
} from "@/lib/admin-format";
import { uploadFileWithProgress } from "@/lib/admin-upload";
import { cn } from "@/lib/cn";

interface ProcessingJobRow {
  id: number;
  assetId: number;
  jobType: string;
  status: MediaStatus;
  progress: number;
  maxClipSeconds: number;
  attempts: number;
  maxAttempts: number;
  workerId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  originalFilename: string;
  byteSize: number;
  processedByteSize: number | null;
  originalDurationSec: number | null;
  processedDurationSec: number | null;
  posterRelPath: string | null;
}

interface TransferItem {
  id: string;
  filename: string;
  size: number;
  percent: number;
  state: "uploading" | "done" | "error";
  error?: string;
}

const ACCEPT_ATTR =
  ".jpg,.jpeg,.png,.webp,.avif,.mp4,.mov,.webm,image/jpeg,image/png,image/webp,image/avif,video/mp4,video/quicktime,video/webm";

export function UploadsClient({
  initialMaxUploadMb,
  initialMaxClipSeconds,
  storageRoot,
}: {
  initialMaxUploadMb: number;
  initialMaxClipSeconds: number;
  storageRoot: string;
}) {
  const [jobs, setJobs] = useState<ProcessingJobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [previewJob, setPreviewJob] = useState<ProcessingJobRow | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadJobs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/jobs", { cache: "no-store" });
      const data = (await res.json()) as {
        jobs?: ProcessingJobRow[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Failed to load jobs.");
      setJobs(data.jobs ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load processing queue.",
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/jobs", { cache: "no-store" });
        const data = (await res.json()) as {
          jobs?: ProcessingJobRow[];
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) throw new Error(data.error ?? "Failed to load jobs.");
        setJobs(data.jobs ?? []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load processing queue.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!previewJob) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewJob(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewJob]);

  const hasActive = useMemo(
    () =>
      jobs.some((j) => j.status === "uploaded" || j.status === "processing"),
    [jobs],
  );

  useEffect(() => {
    if (!hasActive) return;
    const interval = setInterval(() => {
      void loadJobs(true);
    }, 2200);
    return () => clearInterval(interval);
  }, [hasActive, loadJobs]);

  async function handleFiles(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;

    const maxBytes = initialMaxUploadMb * 1024 * 1024;

    for (const file of list) {
      const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (file.size > maxBytes) {
        setTransfers((prev) => [
          {
            id: tempId,
            filename: file.name,
            size: file.size,
            percent: 0,
            state: "error",
            error: `File exceeds the ${initialMaxUploadMb} MB limit.`,
          },
          ...prev,
        ]);
        continue;
      }

      setTransfers((prev) => [
        {
          id: tempId,
          filename: file.name,
          size: file.size,
          percent: 0,
          state: "uploading",
        },
        ...prev,
      ]);

      const res = await uploadFileWithProgress(
        "/api/admin/media/upload",
        file,
        (ev) => {
          setTransfers((prev) =>
            prev.map((item) =>
              item.id === tempId ? { ...item, percent: ev.percent } : item,
            ),
          );
        },
      );

      setTransfers((prev) =>
        prev.map((item) =>
          item.id === tempId
            ? {
                ...item,
                percent: res.ok ? 100 : item.percent,
                state: res.ok ? "done" : "error",
                error: res.error,
              }
            : item,
        ),
      );

      if (res.ok) {
        await loadJobs(true);
      }
    }
  }

  async function retryAsset(assetId: number) {
    const res = await fetch(`/api/admin/media/${assetId}/retry`, {
      method: "POST",
    });
    if (res.ok) {
      await loadJobs(true);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#788695] uppercase">
            Streaming Pipeline
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.025em] text-[#182331] sm:text-[1.85rem]">
            Uploads & Video Pipeline
          </h1>
          <p className="mt-1 text-sm text-[#5A6A7C]">
            Stream images and videos up to {initialMaxUploadMb} MB directly to
            disk and monitor FFmpeg jobs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadJobs(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#182331]/10 bg-white/85 px-3.5 py-2 text-xs font-medium text-[#182331] hover:bg-white"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 text-[#5A6A7C]",
                loading && "animate-spin",
              )}
            />
            <span>Refresh Queue</span>
          </button>

          <Link
            href="/admin/media"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#182331]/10 bg-white/85 px-3.5 py-2 text-xs font-semibold text-[#182331] hover:bg-white"
          >
            <span>Open Media Library</span>
          </Link>
        </div>
      </div>

      {/* Pipeline Info Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <div className="psn-glass-panel min-w-0 rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#647486]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EDF2F7] text-[#071607]">
              <UploadCloud className="h-4 w-4" />
            </span>
            <span className="truncate">Streaming Upload Cap</span>
          </div>
          <p className="mt-3 font-display text-2xl font-semibold text-[#182331] tabular-nums">
            {initialMaxUploadMb} MB
          </p>
          <p className="mt-1 text-xs text-[#788695]">
            Zero in-memory file buffering via multipart streaming
          </p>
        </div>

        <div className="psn-glass-panel min-w-0 rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#647486]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#071607] text-[#B7FF00]">
              <Cpu className="h-4 w-4" />
            </span>
            <span className="truncate">Web Playback Video Rule</span>
          </div>
          <p className="mt-3 font-display text-2xl font-semibold text-[#182331] tabular-nums">
            First {initialMaxClipSeconds}s Max
          </p>
          <p className="mt-1 text-xs text-[#788695]">
            Optimized H.264 MP4 (muted, faststart) + JPEG poster
          </p>
        </div>

        <div className="psn-glass-panel min-w-0 rounded-[20px] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#647486]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EDF2F7] text-[#071607]">
              <HardDrive className="h-4 w-4" />
            </span>
            <span className="truncate">Persistent Disk Storage</span>
          </div>
          <p
            title={storageRoot}
            className="psn-wrap-anywhere mt-3 line-clamp-2 font-mono text-xs font-semibold text-[#182331]"
          >
            {storageRoot}
          </p>
          <p className="mt-1.5 text-xs text-[#788695]">
            Separate folders for originals, processed clips, and posters
          </p>
        </div>
      </div>

      {/* Drag-and-Drop Surface */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            void handleFiles(e.dataTransfer.files);
          }
        }}
        className={cn(
          "psn-glass-panel flex flex-col items-center justify-center rounded-[22px] border-2 border-dashed px-5 py-10 text-center transition-colors",
          dragging ? "border-[#071607] bg-[#E8F6CE]/55" : "border-[#C4D1E0]",
        )}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#071607] text-[#B7FF00]">
          <UploadCloud className="h-5 w-5" />
        </div>
        <h2 className="mt-3.5 font-display text-base font-semibold text-[#182331] sm:text-lg">
          Drag and drop media files to upload
        </h2>
        <p className="mt-1 max-w-lg text-xs text-[#647486]">
          Supports JPG, PNG, WebP, AVIF images and MP4, MOV, WebM videos up to{" "}
          {initialMaxUploadMb} MB. Videos are automatically trimmed to the first{" "}
          {initialMaxClipSeconds}s for web playback while keeping the original
          intact.
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#071607] py-1.5 pr-4 pl-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7FF00] text-[#071607]">
            <UploadCloud className="h-3.5 w-3.5" />
          </span>
          <span>Select Files to Upload</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPT_ATTR}
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) {
              void handleFiles(e.target.files);
              e.target.value = "";
            }
          }}
        />
      </div>

      {/* Active Upload Transfers */}
      {transfers.length > 0 && (
        <section className="psn-glass-panel rounded-[22px] p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-[#182331]/8 pb-3">
            <h2 className="text-sm font-semibold text-[#182331]">
              Session Transfers
            </h2>
            <button
              type="button"
              onClick={() =>
                setTransfers((prev) =>
                  prev.filter((t) => t.state === "uploading"),
                )
              }
              className="text-xs font-medium text-[#788695] hover:text-[#182331]"
            >
              Clear finished
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {transfers.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-[#182331]/8 bg-white/85 p-3"
              >
                <div className="flex min-w-0 items-center justify-between gap-3 text-xs">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    {t.state === "done" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#498F00]" />
                    ) : t.state === "error" ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                    ) : (
                      <UploadCloud className="h-4 w-4 shrink-0 text-[#5A6A7C]" />
                    )}
                    <span
                      title={t.filename}
                      className="min-w-0 truncate font-semibold text-[#182331]"
                    >
                      {t.filename}
                    </span>
                    <span className="shrink-0 text-[#788695] tabular-nums">
                      ({formatBytes(t.size)})
                    </span>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-semibold tabular-nums",
                      t.state === "done"
                        ? "text-[#2F6B00]"
                        : t.state === "error"
                          ? "text-[#B91C1C]"
                          : "text-[#35495E]",
                    )}
                  >
                    {t.state === "done"
                      ? "Complete"
                      : t.state === "error"
                        ? "Error"
                        : `${t.percent}%`}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#DCE4EE]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      t.state === "error" ? "bg-[#EF4444]" : "bg-[#071607]",
                    )}
                    style={{ width: `${t.percent}%` }}
                  />
                </div>
                {t.error && (
                  <p className="psn-wrap-anywhere mt-1.5 text-xs text-[#B91C1C]">
                    {t.error}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Video Processing Jobs Queue */}
      <section
        id="processing-queue"
        className="psn-glass-panel rounded-[22px] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#182331]/8 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#071607] text-[#B7FF00]">
              <Film className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-semibold text-[#182331]">
              Video Processing Queue
            </h2>
            <span className="rounded-full bg-[#E6EDF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#4A5B70] tabular-nums">
              {jobs.length}
            </span>
          </div>
          <span className="text-xs text-[#788695]">
            Worker:{" "}
            <code className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#182331]">
              npm run worker:media
            </code>
          </span>
        </div>

        {error && (
          <div className="psn-wrap-anywhere mt-4 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-4 py-3 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-2xl bg-white/70"
              />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#C5D2E0] bg-white/50 px-5 py-10 text-center text-xs text-[#788695]">
            No video processing jobs recorded yet. Upload an MP4, MOV, or WebM
            video above to start the FFmpeg pipeline.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {jobs.map((job) => {
              const statusMeta = MEDIA_STATUS_STYLE[job.status];
              return (
                <div
                  key={job.id}
                  className="psn-glass-subtle flex min-w-0 flex-col gap-3.5 rounded-2xl p-3.5 sm:flex-row sm:items-center"
                >
                  {/* Poster / Preview Trigger */}
                  <button
                    type="button"
                    disabled={job.status !== "ready"}
                    onClick={() => setPreviewJob(job)}
                    className="group relative h-[76px] w-full shrink-0 overflow-hidden rounded-xl border border-[#182331]/10 bg-[#10161F] disabled:cursor-default sm:w-32"
                  >
                    {job.posterRelPath ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/admin/media/${job.assetId}/file?variant=poster`}
                        alt={job.originalFilename}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#94A3B8]">
                        <Film className="h-5 w-5" />
                      </div>
                    )}
                    {job.status === "ready" && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-90 transition-opacity group-hover:bg-black/45">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#071607]/90 text-[#B7FF00]">
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        </span>
                      </span>
                    )}
                  </button>

                  {/* Job Details & Progress */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <Link
                            href={`/admin/media?asset=${job.assetId}`}
                            title={job.originalFilename}
                            className="min-w-0 truncate text-sm font-semibold text-[#182331] hover:text-[#071607] hover:underline"
                          >
                            {job.originalFilename}
                          </Link>
                          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#647486] tabular-nums">
                            #{job.id}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#647486] tabular-nums">
                          <span>Max {job.maxClipSeconds}s</span>
                          <span>·</span>
                          <span>
                            {formatDuration(job.originalDurationSec)} →{" "}
                            <strong className="font-semibold text-[#1B3A06]">
                              {formatDuration(job.processedDurationSec)}
                            </strong>
                          </span>
                          <span>·</span>
                          <span>
                            {formatBytes(job.byteSize)}
                            {job.processedByteSize
                              ? ` → ${formatBytes(job.processedByteSize)}`
                              : ""}
                          </span>
                          <span>·</span>
                          <span>{formatAdminDateTime(job.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {job.status === "ready" && (
                          <button
                            type="button"
                            onClick={() => setPreviewJob(job)}
                            className="inline-flex items-center gap-1 rounded-full border border-[#182331]/12 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#182331] hover:bg-[#F4F7FB]"
                          >
                            <Play className="h-3 w-3" />
                            <span>Preview</span>
                          </button>
                        )}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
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

                        {job.status === "failed" && (
                          <button
                            type="button"
                            onClick={() => void retryAsset(job.assetId)}
                            className="rounded-full bg-[#071607] px-2.5 py-1 text-[11px] font-semibold text-[#B7FF00] hover:bg-[#142D0B]"
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            job.status === "failed"
                              ? "bg-[#EF4444]"
                              : "bg-[#071607]",
                          )}
                          style={{
                            width: `${job.status === "ready" ? 100 : Math.max(6, job.progress)}%`,
                          }}
                        />
                      </div>
                      <span className="w-10 shrink-0 text-right text-[11px] font-semibold text-[#5A6A7C] tabular-nums">
                        {job.status === "ready" ? "100%" : `${job.progress}%`}
                      </span>
                    </div>

                    {job.errorMessage && (
                      <p className="psn-wrap-anywhere mt-2 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-3 py-2 text-xs text-[#991B1B]">
                        {job.errorMessage}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Processed Clip Preview Modal */}
      {previewJob && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Processed video clip preview"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewJob(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#182331]/45 p-3 backdrop-blur-sm sm:p-5"
        >
          <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[22px] border border-white/90 bg-[#F4F7FB]/98 shadow-2xl">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#182331]/10 bg-white/85 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <h3 className="psn-wrap-anywhere line-clamp-2 font-display text-base font-semibold text-[#182331]">
                  {previewJob.originalFilename}
                </h3>
                <p className="mt-0.5 text-xs text-[#647486] tabular-nums">
                  Processed Web Clip:{" "}
                  {formatDuration(previewJob.processedDurationSec)} (from{" "}
                  {formatDuration(previewJob.originalDurationSec)}) ·{" "}
                  {formatBytes(previewJob.processedByteSize)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewJob(null)}
                aria-label="Close video preview"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#182331]/12 bg-white text-[#5A6A7C] hover:text-[#182331]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="overflow-hidden rounded-2xl bg-black">
                <video
                  src={`/api/admin/media/${previewJob.assetId}/file?variant=processed`}
                  poster={
                    previewJob.posterRelPath
                      ? `/api/admin/media/${previewJob.assetId}/file?variant=poster`
                      : undefined
                  }
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="max-h-[440px] w-full"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

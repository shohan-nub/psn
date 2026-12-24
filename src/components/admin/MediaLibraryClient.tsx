"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  Replace,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { MediaKind, MediaStatus } from "@/db/schema";
import {
  formatAdminDate,
  formatAdminDateTime,
  formatBytes,
  formatDuration,
  MEDIA_STATUS_STYLE,
} from "@/lib/admin-format";
import { uploadFileWithProgress } from "@/lib/admin-upload";
import { cn } from "@/lib/cn";

export interface MediaLibraryItem {
  id: number;
  publicId: string;
  kind: MediaKind;
  status: MediaStatus;
  originalFilename: string;
  mimeType: string;
  extension: string;
  byteSize: number;
  processedByteSize: number | null;
  width: number | null;
  height: number | null;
  originalDurationSec: number | null;
  processedDurationSec: number | null;
  videoCodec: string | null;
  originalRelPath: string;
  processedRelPath: string | null;
  posterRelPath: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  assignedSlotCount: number;
  processingProgress: number;
}

interface ActiveTransfer {
  tempId: string;
  filename: string;
  size: number;
  percent: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

interface AssetDetailPayload {
  asset: MediaLibraryItem;
  assignedSlots: Array<{
    id: number;
    sectionKey: string;
    sectionLabel: string;
    slotKey: string;
    slotLabel: string;
  }>;
  jobs: Array<{
    id: number;
    status: MediaStatus;
    progress: number;
    maxClipSeconds: number;
    attempts: number;
    errorMessage: string | null;
    createdAt: string;
    completedAt: string | null;
  }>;
}

const ACCEPT_ATTR =
  ".jpg,.jpeg,.png,.webp,.avif,.mp4,.mov,.webm,image/jpeg,image/png,image/webp,image/avif,video/mp4,video/quicktime,video/webm";

export function MediaLibraryClient({
  initialMaxUploadMb,
  initialMaxClipSeconds,
}: {
  initialMaxUploadMb: number;
  initialMaxClipSeconds: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [maxUploadMb, setMaxUploadMb] = useState(initialMaxUploadMb);
  const [maxClipSeconds, setMaxClipSeconds] = useState(initialMaxClipSeconds);

  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") ?? "");
  const [kindFilter, setKindFilter] = useState<string>(
    searchParams.get("kind") ?? "all",
  );
  const [statusFilter, setStatusFilter] = useState<string>(
    searchParams.get("status") ?? "all",
  );

  const [transfers, setTransfers] = useState<ActiveTransfer[]>([]);
  const [dragging, setDragging] = useState(false);

  const [selectedAssetId, setSelectedAssetId] = useState<number | null>(() => {
    const param = searchParams.get("asset");
    const parsed = param ? Number.parseInt(param, 10) : Number.NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });
  const [detailData, setDetailData] = useState<AssetDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [previewVariant, setPreviewVariant] = useState<"processed" | "original">(
    "processed",
  );
  const [cacheBust, setCacheBust] = useState(0);

  const [replacingId, setReplacingId] = useState<number | null>(null);
  const [replaceProgress, setReplaceProgress] = useState<number>(0);
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const [replaceNotice, setReplaceNotice] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MediaLibraryItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const fetchMedia = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        if (kindFilter !== "all") params.set("kind", kindFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);

        const res = await fetch(`/api/admin/media?${params.toString()}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          router.replace("/admin/login");
          return;
        }
        const data = (await res.json()) as {
          items?: MediaLibraryItem[];
          config?: { maxUploadMb: number; maxVideoClipSeconds: number };
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? "Failed to fetch media items.");
        }
        setItems(data.items ?? []);
        if (data.config) {
          setMaxUploadMb(data.config.maxUploadMb);
          setMaxClipSeconds(data.config.maxVideoClipSeconds);
        }
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : "Unable to load media library.",
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [kindFilter, router, searchQuery, statusFilter],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMedia(false);
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchMedia]);

  const hasActiveJobs = useMemo(
    () =>
      items.some(
        (item) => item.status === "uploaded" || item.status === "processing",
      ),
    [items],
  );

  useEffect(() => {
    if (!hasActiveJobs) return;
    const interval = setInterval(() => {
      void fetchMedia(true);
    }, 2500);
    return () => clearInterval(interval);
  }, [hasActiveJobs, fetchMedia]);

  const loadAssetDetail = useCallback(async (assetId: number) => {
    try {
      const res = await fetch(`/api/admin/media/${assetId}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setDetailData(null);
        return;
      }
      const payload = (await res.json()) as AssetDetailPayload;
      setDetailData(payload);
      setPreviewVariant(
        payload.asset.processedRelPath ? "processed" : "original",
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openAssetDetail = useCallback(
    (assetId: number) => {
      setSelectedAssetId(assetId);
      setDetailLoading(true);
      setReplaceError(null);
      setReplaceNotice(null);
      void loadAssetDetail(assetId);
    },
    [loadAssetDetail],
  );

  const closeAssetDetail = useCallback(() => {
    setSelectedAssetId(null);
    setDetailData(null);
    setReplaceError(null);
    setReplaceNotice(null);
  }, []);

  useEffect(() => {
    if (!deleteTarget && selectedAssetId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
        return;
      }
      if (selectedAssetId !== null && replacingId === null) {
        closeAssetDetail();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, deleting, selectedAssetId, replacingId, closeAssetDetail]);

  const liveSelectedStatus = useMemo(
    () =>
      selectedAssetId
        ? items.find((i) => i.id === selectedAssetId)?.status ?? null
        : null,
    [items, selectedAssetId],
  );

  useEffect(() => {
    if (!selectedAssetId) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/admin/media/${selectedAssetId}`, {
        cache: "no-store",
      });
      if (cancelled) return;
      if (!res.ok) {
        setDetailData(null);
        setDetailLoading(false);
        return;
      }
      const payload = (await res.json()) as AssetDetailPayload;
      if (cancelled) return;
      setDetailData(payload);
      setPreviewVariant(
        payload.asset.processedRelPath ? "processed" : "original",
      );
      setCacheBust((v) => v + 1);
      setDetailLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedAssetId, liveSelectedStatus]);

  async function handleFilesSelected(files: FileList | File[]) {
    const list = Array.from(files);
    if (list.length === 0) return;

    const maxBytes = maxUploadMb * 1024 * 1024;

    for (const file of list) {
      const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      if (file.size > maxBytes) {
        setTransfers((prev) => [
          {
            tempId,
            filename: file.name,
            size: file.size,
            percent: 0,
            status: "error",
            error: `Exceeds configured ${maxUploadMb} MB limit.`,
          },
          ...prev,
        ]);
        continue;
      }

      setTransfers((prev) => [
        {
          tempId,
          filename: file.name,
          size: file.size,
          percent: 0,
          status: "uploading",
        },
        ...prev,
      ]);

      const result = await uploadFileWithProgress(
        "/api/admin/media/upload",
        file,
        (ev) => {
          setTransfers((prev) =>
            prev.map((t) =>
              t.tempId === tempId ? { ...t, percent: ev.percent } : t,
            ),
          );
        },
      );

      setTransfers((prev) =>
        prev.map((t) =>
          t.tempId === tempId
            ? {
                ...t,
                percent: result.ok ? 100 : t.percent,
                status: result.ok ? "done" : "error",
                error: result.error,
              }
            : t,
        ),
      );

      if (result.ok) {
        await fetchMedia(true);
      }
    }
  }

  async function handleReplaceFile(file: File, assetId: number) {
    setReplacingId(assetId);
    setReplaceProgress(0);
    setReplaceError(null);
    setReplaceNotice(null);

    const res = await uploadFileWithProgress(
      `/api/admin/media/${assetId}/replace`,
      file,
      (ev) => setReplaceProgress(ev.percent),
    );

    setReplacingId(null);

    if (!res.ok) {
      setReplaceError(res.error ?? "Failed to replace asset.");
      return;
    }

    const returnedAsset = res.data.asset as
      | { id?: number; kind?: MediaKind }
      | undefined;
    const preservedDefault = res.data.preservedDefault === true;
    const reassignedCount =
      typeof res.data.reassignedSlotCount === "number"
        ? res.data.reassignedSlotCount
        : 0;
    const targetAssetId =
      typeof returnedAsset?.id === "number" && returnedAsset.id > 0
        ? returnedAsset.id
        : assetId;

    setCacheBust((v) => v + 1);

    if (preservedDefault && targetAssetId !== assetId) {
      setSelectedAssetId(targetAssetId);
      setReplaceNotice(
        reassignedCount > 0
          ? `Original default asset was preserved for Restore Default. Created replacement asset #${targetAssetId} and updated ${reassignedCount} active slot${reassignedCount === 1 ? "" : "s"}.`
          : `Original default asset was preserved for Restore Default. Created replacement asset #${targetAssetId}.`,
      );
    } else {
      setReplaceNotice(
        returnedAsset?.kind === "video"
          ? "Replacement video uploaded and queued for FFmpeg processing."
          : "Replacement file saved and active website slots refreshed.",
      );
    }

    await Promise.all([fetchMedia(true), loadAssetDetail(targetAssetId)]);
  }

  async function handleRetryProcessing(assetId: number) {
    const res = await fetch(`/api/admin/media/${assetId}/retry`, {
      method: "POST",
    });
    if (res.ok) {
      await fetchMedia(true);
      if (selectedAssetId === assetId) {
        await loadAssetDetail(assetId);
      }
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/admin/media/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to delete media asset.");
      }

      if (selectedAssetId === deleteTarget.id) {
        closeAssetDetail();
      }
      setDeleteTarget(null);
      await fetchMedia(true);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete asset.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#788695] uppercase">
            Asset Repository
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.025em] text-[#182331] sm:text-[1.85rem]">
            Media Library
          </h1>
          <p className="mt-1 text-sm text-[#5A6A7C]">
            Upload, preview, replace, and organize images and web-optimized
            video clips.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchMedia(false)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#182331]/10 bg-white/85 px-3.5 py-2 text-xs font-medium text-[#182331] transition-colors hover:bg-white"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5 text-[#5A6A7C]", loading && "animate-spin")}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-[#071607] py-1.5 pr-4 pl-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7FF00] text-[#071607]">
              <UploadCloud className="h-3.5 w-3.5" />
            </span>
            <span>Upload Media</span>
          </button>

          <input
            ref={uploadInputRef}
            type="file"
            accept={ACCEPT_ATTR}
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                void handleFilesSelected(e.target.files);
                e.target.value = "";
              }
            }}
          />
        </div>
      </div>

      {/* Streaming Upload Dropzone */}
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
            void handleFilesSelected(e.dataTransfer.files);
          }
        }}
        className={cn(
          "psn-glass-panel rounded-[20px] border-2 border-dashed px-4 py-5 transition-colors sm:px-6",
          dragging ? "border-[#071607] bg-[#E8F6CE]/55" : "border-[#C4D1E0]",
        )}
      >
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#071607] text-[#B7FF00]">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#182331]">
                Drop images or videos here to upload directly to storage
              </p>
              <p className="mt-0.5 text-xs text-[#647486]">
                Images: JPG, PNG, WebP, AVIF · Videos: MP4, MOV, WebM · Max{" "}
                {maxUploadMb} MB · Auto-optimized to first {maxClipSeconds}s
                H.264 clip + poster.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="shrink-0 rounded-full border border-[#182331]/12 bg-white px-4 py-2 text-xs font-semibold text-[#182331] transition-colors hover:bg-[#F4F7FB]"
          >
            Browse Files
          </button>
        </div>

        {/* Live Upload Progress */}
        {transfers.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-[#182331]/10 pt-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5A6A7C]">
                Recent Transfers
              </span>
              <button
                type="button"
                onClick={() =>
                  setTransfers((prev) =>
                    prev.filter((t) => t.status === "uploading"),
                  )
                }
                className="text-[11px] font-medium text-[#788695] hover:text-[#182331]"
              >
                Clear finished
              </button>
            </div>
            {transfers.slice(0, 6).map((t) => (
              <div
                key={t.tempId}
                className="rounded-xl border border-[#182331]/8 bg-white/85 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center justify-between gap-3 text-xs">
                  <span
                    title={t.filename}
                    className="min-w-0 flex-1 truncate font-medium text-[#182331]"
                  >
                    {t.filename}{" "}
                    <span className="text-[#788695] tabular-nums">
                      ({formatBytes(t.size)})
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-semibold tabular-nums",
                      t.status === "done"
                        ? "text-[#2F6B00]"
                        : t.status === "error"
                          ? "text-[#B91C1C]"
                          : "text-[#35495E]",
                    )}
                  >
                    {t.status === "done"
                      ? "Uploaded"
                      : t.status === "error"
                        ? "Failed"
                        : `${t.percent}%`}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE4EE]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      t.status === "error" ? "bg-[#EF4444]" : "bg-[#071607]",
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
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="psn-glass-panel flex flex-col gap-3 rounded-[18px] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#788695]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by filename..."
            aria-label="Search media by filename"
            className="psn-glass-input h-9 w-full rounded-full pr-4 pl-9 text-xs placeholder:text-[#8E9CAC]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#182331]/10 bg-[#E6EDF4]/85 p-0.5">
            {[
              { id: "all", label: "All" },
              { id: "image", label: "Images" },
              { id: "video", label: "Videos" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKindFilter(tab.id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  kindFilter === tab.id
                    ? "bg-[#071607] font-semibold text-[#F4F5F0]"
                    : "text-[#5A6A7C] hover:text-[#182331]",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by processing status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="psn-glass-input h-9 rounded-full px-3.5 text-xs font-medium text-[#182331]"
          >
            <option value="all">All Statuses</option>
            <option value="ready">Ready</option>
            <option value="processing">Processing</option>
            <option value="uploaded">Uploaded</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Error Notice */}
      {loadError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-[#F3BFBF] bg-[#FDEAEA] px-4 py-3 text-sm text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span className="psn-wrap-anywhere">{loadError}</span>
        </div>
      )}

      {/* Media Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 animate-pulse rounded-[20px] bg-white/60"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="psn-glass-panel flex flex-col items-center justify-center rounded-[22px] px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6EDF4] text-[#5A6A7C]">
            <Layers className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-[#182331]">
            No media assets match your filter
          </h2>
          <p className="mt-1 max-w-sm text-xs text-[#788695]">
            Upload an image or video above, or clear active search and status
            filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const statusMeta = MEDIA_STATUS_STYLE[item.status];
            const thumbUrl =
              item.kind === "image"
                ? `/api/admin/media/${item.id}/file?variant=original&v=${cacheBust}`
                : item.posterRelPath
                  ? `/api/admin/media/${item.id}/file?variant=poster&v=${cacheBust}`
                  : null;

            return (
              <article
                key={item.id}
                data-media-card={item.id}
                className="psn-glass-panel group flex min-w-0 flex-col overflow-hidden rounded-[20px] p-2.5 transition-colors hover:bg-white/90"
              >
                {/* Thumbnail */}
                <button
                  type="button"
                  onClick={() => openAssetDetail(item.id)}
                  className="relative aspect-[16/10] w-full overflow-hidden rounded-[14px] bg-[#DCE4EE] text-left"
                >
                  {thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbUrl}
                      alt={item.originalFilename}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#5A6A7C]">
                      {item.status === "processing" ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[#071607]" />
                      ) : (
                        <Film className="h-5 w-5 text-[#071607]" />
                      )}
                      <span className="text-[11px] font-medium">
                        {item.status === "processing"
                          ? `Processing ${item.processingProgress}%`
                          : "Video Asset"}
                      </span>
                    </div>
                  )}

                  {/* Top Badges */}
                  <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#182331]/82 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
                      {item.kind === "video" ? (
                        <Film className="h-3 w-3 text-[#B7FF00]" />
                      ) : (
                        <ImageIcon className="h-3 w-3 text-[#B7FF00]" />
                      )}
                      <span>{item.extension}</span>
                    </span>

                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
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
                  </div>

                  {/* Video duration pill */}
                  {item.kind === "video" && (
                    <div className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-[#071607]/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#F4F5F0] tabular-nums">
                      <Play className="h-3 w-3 fill-[#B7FF00] text-[#B7FF00]" />
                      <span>
                        {item.processedDurationSec
                          ? formatDuration(item.processedDurationSec)
                          : item.originalDurationSec
                            ? formatDuration(item.originalDurationSec)
                            : "Video"}
                      </span>
                    </div>
                  )}
                </button>

                {/* Card Body */}
                <div className="flex min-w-0 flex-1 flex-col justify-between px-1.5 pt-3 pb-0.5">
                  <div className="min-w-0">
                    <p
                      title={item.originalFilename}
                      className="truncate text-sm font-semibold text-[#182331]"
                    >
                      {item.originalFilename}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#788695] tabular-nums">
                      <span>{formatBytes(item.byteSize)}</span>
                      {item.width && item.height && (
                        <>
                          <span>·</span>
                          <span>
                            {item.width}×{item.height}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span>{formatAdminDate(item.createdAt)}</span>
                    </div>

                    {(item.status === "uploaded" ||
                      item.status === "processing") && (
                      <div className="mt-2.5 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-medium text-[#5A6A7C]">
                          <span>FFmpeg processing</span>
                          <span className="tabular-nums">
                            {item.processingProgress}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCE4EE]">
                          <div
                            className="h-full rounded-full bg-[#071607] transition-all"
                            style={{
                              width: `${Math.max(8, item.processingProgress)}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {item.status === "failed" && item.errorMessage && (
                      <p className="psn-wrap-anywhere mt-2 line-clamp-2 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-2.5 py-1.5 text-[11px] text-[#991B1B]">
                        {item.errorMessage}
                      </p>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="mt-3 flex min-w-0 items-center justify-between gap-2 border-t border-[#182331]/8 pt-2.5">
                    <span className="min-w-0 truncate text-xs font-medium text-[#647486] tabular-nums">
                      {item.assignedSlotCount > 0
                        ? `Used in ${item.assignedSlotCount} slot${item.assignedSlotCount === 1 ? "" : "s"}`
                        : "Unassigned"}
                    </span>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openAssetDetail(item.id)}
                        title="Preview and inspect file details"
                        aria-label={`Inspect ${item.originalFilename}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#182331]/10 bg-white text-[#35495E] transition-colors hover:bg-[#071607] hover:text-[#B7FF00]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>

                      {item.status === "failed" && item.kind === "video" && (
                        <button
                          type="button"
                          onClick={() => void handleRetryProcessing(item.id)}
                          title="Retry video processing"
                          aria-label={`Retry processing ${item.originalFilename}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E8F6CE] text-[#1B3A06] transition-colors hover:bg-[#D8F0AC]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(item);
                        }}
                        title="Delete asset"
                        aria-label={`Delete ${item.originalFilename}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#182331]/10 bg-white text-[#788695] transition-colors hover:border-[#F3BFBF] hover:bg-[#FDEAEA] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Hidden Replace Input (accepts both image and video; backend checks slot compatibility) */}
      <input
        ref={replaceInputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && selectedAssetId) {
            void handleReplaceFile(file, selectedAssetId);
          }
          e.target.value = "";
        }}
      />

      {/* Asset Preview & Details Modal (Viewport-safe with sticky header & footer) */}
      {selectedAssetId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Media asset details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#182331]/40 p-3 backdrop-blur-sm sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget && replacingId === null) {
              closeAssetDetail();
            }
          }}
        >
          <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-[22px] border border-white/90 bg-[#F4F7FB]/98 shadow-2xl sm:max-h-[calc(100dvh-2.5rem)]">
            {/* Sticky Modal Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#182331]/10 bg-white/85 px-4 py-3.5 sm:px-6">
              <div className="min-w-0 flex-1">
                <h2 className="psn-wrap-anywhere line-clamp-2 font-display text-base font-semibold text-[#182331] sm:text-lg">
                  {detailData?.asset.originalFilename ?? "Loading asset..."}
                </h2>
                <p className="mt-0.5 truncate text-xs text-[#788695]">
                  Asset #{selectedAssetId}
                  {detailData?.asset.publicId
                    ? ` · ${detailData.asset.publicId}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={closeAssetDetail}
                aria-label="Close asset details"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#182331]/12 bg-white text-[#5A6A7C] hover:text-[#182331]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Modal Body */}
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              {detailLoading || !detailData ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="h-6 w-6 animate-spin text-[#071607]" />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Preview Stage */}
                  <div className="min-w-0 space-y-3 lg:col-span-7">
                    <div className="overflow-hidden rounded-[18px] border border-[#182331]/10 bg-[#10161F]">
                      {detailData.asset.kind === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/admin/media/${detailData.asset.id}/file?variant=original&v=${cacheBust}`}
                          alt={detailData.asset.originalFilename}
                          className="max-h-[380px] w-full object-contain"
                        />
                      ) : (
                        <video
                          key={`${detailData.asset.id}-${previewVariant}-${cacheBust}`}
                          src={`/api/admin/media/${detailData.asset.id}/file?variant=${
                            previewVariant === "processed" &&
                            detailData.asset.processedRelPath
                              ? "processed"
                              : "original"
                          }&v=${cacheBust}`}
                          poster={
                            detailData.asset.posterRelPath
                              ? `/api/admin/media/${detailData.asset.id}/file?variant=poster&v=${cacheBust}`
                              : undefined
                          }
                          controls
                          playsInline
                          muted
                          loop
                          className="max-h-[380px] w-full bg-black"
                        />
                      )}
                    </div>

                    {detailData.asset.kind === "video" && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex rounded-full border border-[#182331]/10 bg-white p-0.5">
                          <button
                            type="button"
                            disabled={!detailData.asset.processedRelPath}
                            onClick={() => setPreviewVariant("processed")}
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-medium transition-colors disabled:opacity-40",
                              previewVariant === "processed" &&
                                detailData.asset.processedRelPath
                                ? "bg-[#071607] font-semibold text-[#B7FF00]"
                                : "text-[#5A6A7C] hover:text-[#182331]",
                            )}
                          >
                            Web Clip (
                            {formatDuration(
                              detailData.asset.processedDurationSec,
                            )}
                            )
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewVariant("original")}
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                              previewVariant === "original" ||
                                !detailData.asset.processedRelPath
                                ? "bg-[#071607] font-semibold text-[#B7FF00]"
                                : "text-[#5A6A7C] hover:text-[#182331]",
                            )}
                          >
                            Original (
                            {formatDuration(
                              detailData.asset.originalDurationSec,
                            )}
                            )
                          </button>
                        </div>

                        {detailData.asset.status === "failed" && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleRetryProcessing(detailData.asset.id)
                            }
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F6CE] px-3 py-1.5 text-xs font-semibold text-[#1B3A06] hover:bg-[#D8F0AC]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Retry FFmpeg Job</span>
                          </button>
                        )}
                      </div>
                    )}

                    {replaceNotice && (
                      <div className="flex items-start gap-2 rounded-xl border border-[#C1E483] bg-[#E8F6CE] px-3.5 py-2.5 text-xs text-[#1B3A06]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#498F00]" />
                        <span className="psn-wrap-anywhere">
                          {replaceNotice}
                        </span>
                      </div>
                    )}

                    {replaceError && (
                      <div className="flex items-start gap-2 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-3.5 py-2.5 text-xs text-[#991B1B]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                        <span className="psn-wrap-anywhere">
                          {replaceError}
                        </span>
                      </div>
                    )}

                    {replacingId !== null && (
                      <div className="rounded-xl border border-[#182331]/10 bg-white p-3.5">
                        <div className="flex justify-between text-xs font-medium text-[#182331]">
                          <span>Streaming replacement file...</span>
                          <span className="tabular-nums">
                            {replaceProgress}%
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#DCE4EE]">
                          <div
                            className="h-full rounded-full bg-[#071607]"
                            style={{ width: `${replaceProgress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Metadata Panel */}
                  <div className="min-w-0 space-y-3.5 lg:col-span-5">
                    <div className="rounded-[18px] border border-[#182331]/8 bg-white/90 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#647486]">
                          Status
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                            MEDIA_STATUS_STYLE[detailData.asset.status]
                              .badgeClass,
                          )}
                        >
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              MEDIA_STATUS_STYLE[detailData.asset.status]
                                .dotClass,
                            )}
                          />
                          <span>
                            {MEDIA_STATUS_STYLE[detailData.asset.status].label}
                          </span>
                        </span>
                      </div>

                      <dl className="mt-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-3">
                          <dt className="shrink-0 text-[#788695]">Type</dt>
                          <dd className="psn-wrap-anywhere text-right font-semibold text-[#182331] uppercase">
                            {detailData.asset.kind} ({detailData.asset.mimeType}
                            )
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="shrink-0 text-[#788695]">
                            Original Size
                          </dt>
                          <dd className="font-semibold text-[#182331] tabular-nums">
                            {formatBytes(detailData.asset.byteSize)}
                          </dd>
                        </div>
                        {detailData.asset.processedByteSize != null && (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="shrink-0 text-[#788695]">
                              Web Clip Size
                            </dt>
                            <dd className="font-semibold text-[#2F6B00] tabular-nums">
                              {formatBytes(detailData.asset.processedByteSize)}
                            </dd>
                          </div>
                        )}
                        {detailData.asset.width && detailData.asset.height && (
                          <div className="flex items-center justify-between gap-3">
                            <dt className="shrink-0 text-[#788695]">
                              Dimensions
                            </dt>
                            <dd className="font-semibold text-[#182331] tabular-nums">
                              {detailData.asset.width} ×{" "}
                              {detailData.asset.height}
                            </dd>
                          </div>
                        )}
                        {detailData.asset.kind === "video" && (
                          <>
                            <div className="flex items-center justify-between gap-3">
                              <dt className="shrink-0 text-[#788695]">
                                Original Duration
                              </dt>
                              <dd className="font-semibold text-[#182331] tabular-nums">
                                {formatDuration(
                                  detailData.asset.originalDurationSec,
                                )}
                              </dd>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <dt className="shrink-0 text-[#788695]">
                                Web Clip Duration
                              </dt>
                              <dd className="font-semibold text-[#2F6B00] tabular-nums">
                                {formatDuration(
                                  detailData.asset.processedDurationSec,
                                )}
                              </dd>
                            </div>
                            {detailData.asset.videoCodec && (
                              <div className="flex items-center justify-between gap-3">
                                <dt className="shrink-0 text-[#788695]">
                                  Codec
                                </dt>
                                <dd className="font-semibold text-[#182331] uppercase">
                                  {detailData.asset.videoCodec}
                                </dd>
                              </div>
                            )}
                          </>
                        )}
                        <div className="flex items-start justify-between gap-3">
                          <dt className="shrink-0 text-[#788695]">Uploaded</dt>
                          <dd className="text-right font-semibold text-[#182331]">
                            {formatAdminDateTime(detailData.asset.createdAt)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {/* Assigned Website Slots */}
                    <div className="rounded-[18px] border border-[#182331]/8 bg-white/90 p-4">
                      <h3 className="text-[11px] font-semibold tracking-wide text-[#5A6A7C] uppercase">
                        Assigned Website Slots (
                        {detailData.assignedSlots.length})
                      </h3>
                      {detailData.assignedSlots.length === 0 ? (
                        <p className="mt-2 text-xs text-[#788695]">
                          Not currently assigned to any website slot.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {detailData.assignedSlots.map((slot) => (
                            <li
                              key={slot.id}
                              className="flex min-w-0 items-center gap-2 rounded-xl bg-[#EDF2F7] px-3 py-1.5 text-xs font-medium text-[#182331]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#498F00]" />
                              <span className="truncate">
                                {slot.sectionLabel} · {slot.slotLabel}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-2.5 text-[11px] leading-relaxed text-[#788695]">
                        Replace File accepts either an image or video when all
                        assigned slots support that type. Original default
                        assets are preserved for Restore Default.
                      </p>
                    </div>

                    {detailData.asset.errorMessage && (
                      <div className="rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] p-3 text-xs text-[#991B1B]">
                        <p className="font-semibold">Processing Error</p>
                        <p className="psn-wrap-anywhere mt-1">
                          {detailData.asset.errorMessage}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky Modal Footer */}
            {detailData && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#182331]/10 bg-white/85 px-4 py-3 sm:px-6">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteTarget(detailData.asset);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F3BFBF] bg-[#FDEAEA] px-3.5 py-2 text-xs font-semibold text-[#B91C1C] transition-colors hover:bg-[#FBD7D7]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={closeAssetDetail}
                    className="rounded-full border border-[#182331]/12 bg-white px-4 py-2 text-xs font-medium text-[#35495E] hover:bg-[#EDF2F7]"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={replacingId !== null}
                    onClick={() => replaceInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#071607] px-4 py-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B] disabled:opacity-60"
                  >
                    <Replace className="h-3.5 w-3.5 text-[#B7FF00]" />
                    <span>Replace File (Image / Video)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm media deletion"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#182331]/45 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[22px] border border-white/90 bg-[#F7F9FC]/98 p-5 shadow-2xl sm:p-6">
            <h2 className="font-display text-lg font-semibold text-[#182331]">
              Delete media asset?
            </h2>
            <p className="mt-2 text-sm text-[#5A6A7C]">
              This permanently removes{" "}
              <span className="psn-wrap-anywhere font-semibold text-[#182331]">
                {deleteTarget.originalFilename}
              </span>{" "}
              from MariaDB and local disk storage.
            </p>
            {deleteTarget.assignedSlotCount > 0 && (
              <p className="mt-3 rounded-xl border border-[#EED27E] bg-[#FEF5D6] px-3.5 py-2.5 text-xs text-[#7A5200]">
                This asset is currently assigned to{" "}
                {deleteTarget.assignedSlotCount} website media slot
                {deleteTarget.assignedSlotCount === 1 ? "" : "s"}. Unassign it
                in Section Manager before deleting.
              </p>
            )}
            {deleteError && (
              <p className="psn-wrap-anywhere mt-3 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-3.5 py-2.5 text-xs text-[#991B1B]">
                {deleteError}
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-full border border-[#182331]/12 bg-white px-4 py-2 text-xs font-medium text-[#35495E] hover:bg-[#EDF2F7]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-full bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

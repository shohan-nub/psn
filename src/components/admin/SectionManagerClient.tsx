"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Film,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Unlink2,
  UploadCloud,
  X,
} from "lucide-react";
import type { MediaKind, MediaStatus, SlotAcceptedKind } from "@/db/schema";
import {
  formatBytes,
  formatDuration,
  MEDIA_STATUS_STYLE,
} from "@/lib/admin-format";
import { uploadFileWithProgress } from "@/lib/admin-upload";
import { cn } from "@/lib/cn";

interface AssignedAsset {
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
  processedRelPath: string | null;
  posterRelPath: string | null;
  processingProgress?: number;
}

interface SectionSlot {
  id: number;
  sectionKey: string;
  slotKey: string;
  sectionLabel: string;
  slotLabel: string;
  description: string | null;
  acceptedKind: SlotAcceptedKind;
  acceptedMediaTypes: ("image" | "video")[];
  sectionOrder: number;
  slotOrder: number;
  assetId: number | null;
  defaultAssetId: number | null;
  defaultStaticPath: string | null;
  asset: AssignedAsset | null;
  defaultAsset: {
    id: number;
    originalFilename: string;
    kind: MediaKind;
  } | null;
  isDefault: boolean;
}

interface SectionGroup {
  sectionKey: string;
  sectionLabel: string;
  sectionOrder: number;
  totalSlots: number;
  configuredSlots: number;
  slots: SectionSlot[];
}

interface SectionSummary {
  totalSections: number;
  totalSlots: number;
  assignedSlots: number;
  emptySlots: number;
}

const IMAGE_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif";
const VIDEO_ACCEPT = ".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm";
const ANY_ACCEPT = `${IMAGE_ACCEPT},${VIDEO_ACCEPT}`;

export function SectionManagerClient() {
  const searchParams = useSearchParams();
  const initialSectionParam = searchParams.get("section") ?? "";

  const [sections, setSections] = useState<SectionGroup[]>([]);
  const [summary, setSummary] = useState<SectionSummary>({
    totalSections: 0,
    totalSlots: 0,
    assignedSlots: 0,
    emptySlots: 0,
  });
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() =>
    initialSectionParam ? new Set([initialSectionParam]) : new Set(),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [maxUploadMb, setMaxUploadMb] = useState(500);
  const [maxClipSeconds, setMaxClipSeconds] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [busySlotId, setBusySlotId] = useState<number | null>(null);

  // Unified Media Picker Modal State
  const [pickerSlot, setPickerSlot] = useState<SectionSlot | null>(null);
  const [pickerMode, setPickerMode] = useState<"library" | "upload">("library");
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerKindFilter, setPickerKindFilter] = useState<
    "all" | "image" | "video"
  >("all");
  const [pickerAssets, setPickerAssets] = useState<AssignedAsset[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [stagedAsset, setStagedAsset] = useState<AssignedAsset | null>(null);
  const [stagedProgress, setStagedProgress] = useState<number>(100);

  // Inline Upload State inside Unified Media Picker
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadFilename, setUploadFilename] = useState<string | null>(null);
  const [modalDragging, setModalDragging] = useState(false);
  const modalFileInputRef = useRef<HTMLInputElement>(null);

  const loadSections = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/sections", { cache: "no-store" });
      const data = (await res.json()) as {
        sections?: SectionGroup[];
        summary?: SectionSummary;
        config?: { maxUploadMb: number; maxVideoClipSeconds: number };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Failed to load sections.");
      const loaded = data.sections ?? [];
      setSections(loaded);
      if (data.summary) {
        setSummary(data.summary);
      } else {
        const totalSlots = loaded.reduce((s, g) => s + g.totalSlots, 0);
        const assignedSlots = loaded.reduce((s, g) => s + g.configuredSlots, 0);
        setSummary({
          totalSections: loaded.length,
          totalSlots,
          assignedSlots,
          emptySlots: Math.max(0, totalSlots - assignedSlots),
        });
      }
      if (data.config) {
        setMaxUploadMb(data.config.maxUploadMb);
        setMaxClipSeconds(data.config.maxVideoClipSeconds);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load website sections.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/sections", { cache: "no-store" });
        const data = (await res.json()) as {
          sections?: SectionGroup[];
          summary?: SectionSummary;
          config?: { maxUploadMb: number; maxVideoClipSeconds: number };
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) throw new Error(data.error ?? "Failed to load sections.");
        const loaded = data.sections ?? [];
        setSections(loaded);
        if (data.summary) {
          setSummary(data.summary);
        } else {
          const totalSlots = loaded.reduce((s, g) => s + g.totalSlots, 0);
          const assignedSlots = loaded.reduce(
            (s, g) => s + g.configuredSlots,
            0,
          );
          setSummary({
            totalSections: loaded.length,
            totalSlots,
            assignedSlots,
            emptySlots: Math.max(0, totalSlots - assignedSlots),
          });
        }
        if (data.config) {
          setMaxUploadMb(data.config.maxUploadMb);
          setMaxClipSeconds(data.config.maxVideoClipSeconds);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load website sections.",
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

  // Close Unified Media Picker cleanly on Escape key
  useEffect(() => {
    if (!pickerSlot) return;
    function onKeyDown(ev: KeyboardEvent) {
      if (ev.key === "Escape" && !uploading) {
        setPickerSlot(null);
        setStagedAsset(null);
        setPickerError(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pickerSlot, uploading]);

  const loadPickerAssets = useCallback(
    async (
      slot: SectionSlot,
      q: string,
      kindOverride: "all" | "image" | "video",
    ) => {
      setPickerLoading(true);
      setPickerError(null);
      try {
        const params = new URLSearchParams();
        if (slot.acceptedKind !== "any") {
          params.set("kind", slot.acceptedKind);
        } else if (kindOverride !== "all") {
          params.set("kind", kindOverride);
        }
        if (q.trim()) {
          params.set("q", q.trim());
        }
        const res = await fetch(`/api/admin/media?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          items?: AssignedAsset[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error ?? "Failed to load media.");
        setPickerAssets(data.items ?? []);
      } catch (err) {
        setPickerError(
          err instanceof Error ? err.message : "Failed to fetch library media.",
        );
      } finally {
        setPickerLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!pickerSlot) return;
    const timer = setTimeout(() => {
      void loadPickerAssets(pickerSlot, pickerQuery, pickerKindFilter);
    }, 120);
    return () => clearTimeout(timer);
  }, [pickerSlot, pickerQuery, pickerKindFilter, loadPickerAssets]);

  // Poll staged video while FFmpeg processes so progress updates live and Save unlocks on Ready
  useEffect(() => {
    if (
      !stagedAsset ||
      (stagedAsset.status !== "uploaded" && stagedAsset.status !== "processing")
    ) {
      return;
    }
    const interval = setInterval(async () => {
      const res = await fetch(`/api/admin/media/${stagedAsset.id}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        asset?: AssignedAsset;
        jobs?: Array<{ progress: number }>;
      };
      if (payload.asset) {
        const progress =
          payload.asset.status === "ready"
            ? 100
            : payload.jobs?.[0]?.progress ?? 15;
        setStagedProgress(progress);
        setStagedAsset(payload.asset);
        if (
          payload.asset.status === "ready" ||
          payload.asset.status === "failed"
        ) {
          if (pickerSlot) {
            void loadPickerAssets(pickerSlot, pickerQuery, pickerKindFilter);
          }
        }
      }
    }, 1400);
    return () => clearInterval(interval);
  }, [stagedAsset, pickerSlot, pickerQuery, pickerKindFilter, loadPickerAssets]);

  // Filter sections & slots cleanly when searching
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredSections = useMemo(() => {
    if (!normalizedSearch) return sections;
    return sections
      .map((group) => {
        const sectionMatches = group.sectionLabel
          .toLowerCase()
          .includes(normalizedSearch);
        if (sectionMatches) return group;
        const matchingSlots = group.slots.filter((slot) => {
          const hay = [
            slot.slotLabel,
            slot.slotKey,
            slot.description ?? "",
            slot.asset?.originalFilename ?? "",
          ]
            .join(" ")
            .toLowerCase();
          return hay.includes(normalizedSearch);
        });
        return { ...group, slots: matchingSlots };
      })
      .filter((group) => group.slots.length > 0);
  }, [sections, normalizedSearch]);

  function toggleSection(sectionKey: string) {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(sectionKey)) next.delete(sectionKey);
      else next.add(sectionKey);
      return next;
    });
  }

  function expandAll() {
    setExpandedKeys(new Set(sections.map((s) => s.sectionKey)));
  }

  function collapseAll() {
    setExpandedKeys(new Set());
  }

  function openPickerModal(slot: SectionSlot) {
    setPickerSlot(slot);
    setPickerMode("library");
    setPickerQuery("");
    setPickerKindFilter(
      slot.acceptedKind === "image"
        ? "image"
        : slot.acceptedKind === "video"
          ? "video"
          : "all",
    );
    setPickerError(null);
    setStagedAsset(slot.asset ?? null);
    setStagedProgress(slot.asset?.status === "ready" ? 100 : 15);
    setUploadFilename(null);
    setUploadPercent(0);
  }

  function closePickerModal() {
    if (uploading) return;
    setPickerSlot(null);
    setStagedAsset(null);
    setPickerError(null);
  }

  async function handleModalFileUpload(file: File) {
    if (!pickerSlot) return;
    setPickerError(null);

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const isImage = ["jpg", "jpeg", "png", "webp", "avif"].includes(ext);
    const isVideo = ["mp4", "mov", "webm"].includes(ext);

    if (!isImage && !isVideo) {
      setPickerError(
        `Unsupported file ".${ext || "unknown"}". Accepted: JPG, JPEG, PNG, WebP, AVIF, MP4, MOV, WebM.`,
      );
      return;
    }

    if (pickerSlot.acceptedKind === "image" && !isImage) {
      setPickerError(
        `"${pickerSlot.slotLabel}" accepts image files only (JPG, PNG, WebP, AVIF).`,
      );
      return;
    }

    if (pickerSlot.acceptedKind === "video" && !isVideo) {
      setPickerError(
        `"${pickerSlot.slotLabel}" accepts video files only (MP4, MOV, WebM).`,
      );
      return;
    }

    if (file.size > maxUploadMb * 1024 * 1024) {
      setPickerError(`File exceeds the configured ${maxUploadMb} MB limit.`);
      return;
    }

    setUploading(true);
    setUploadFilename(file.name);
    setUploadPercent(0);

    const res = await uploadFileWithProgress(
      "/api/admin/media/upload",
      file,
      (ev) => setUploadPercent(ev.percent),
    );

    setUploading(false);

    if (!res.ok) {
      setPickerError(res.error ?? "Upload failed.");
      return;
    }

    const uploadedAsset = res.data.asset as AssignedAsset | undefined;
    if (uploadedAsset) {
      setStagedAsset(uploadedAsset);
      setStagedProgress(uploadedAsset.status === "ready" ? 100 : 10);
      setPickerMode("library");
      await loadPickerAssets(pickerSlot, pickerQuery, pickerKindFilter);
    }
  }

  async function commitAssignedAsset() {
    if (!pickerSlot || !stagedAsset) return;

    if (
      pickerSlot.acceptedKind !== "any" &&
      stagedAsset.kind !== pickerSlot.acceptedKind
    ) {
      setPickerError(
        `"${pickerSlot.slotLabel}" accepts ${pickerSlot.acceptedKind} files only.`,
      );
      return;
    }

    if (
      stagedAsset.kind === "video" &&
      (stagedAsset.status === "uploaded" || stagedAsset.status === "processing")
    ) {
      setPickerError(
        "Please wait a moment for FFmpeg video processing to finish before publishing.",
      );
      return;
    }

    if (stagedAsset.status === "failed") {
      setPickerError(
        "This video failed FFmpeg processing. Retry processing or choose another file.",
      );
      return;
    }

    setBusySlotId(pickerSlot.id);
    setPickerError(null);
    setSuccessBanner(null);

    try {
      const res = await fetch(`/api/admin/sections/slots/${pickerSlot.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: stagedAsset.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to save media assignment.");
      }

      const updatedSlotName = `${pickerSlot.sectionLabel} · ${pickerSlot.slotLabel}`;
      const chosenFilename = stagedAsset.originalFilename;
      setPickerSlot(null);
      setStagedAsset(null);
      await loadSections(false);
      setSuccessBanner(
        `Published "${chosenFilename}" to ${updatedSlotName}. Live on the website now.`,
      );
    } catch (err) {
      setPickerError(
        err instanceof Error ? err.message : "Unable to assign media asset.",
      );
    } finally {
      setBusySlotId(null);
    }
  }

  async function clearSlotAssignment(slot: SectionSlot) {
    setBusySlotId(slot.id);
    setError(null);
    setSuccessBanner(null);
    try {
      const res = await fetch(`/api/admin/sections/slots/${slot.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to remove slot assignment.");
      }
      await loadSections(false);
      setSuccessBanner(
        `Removed assignment from ${slot.sectionLabel} · ${slot.slotLabel}. Fallback is active.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to remove assignment.",
      );
    } finally {
      setBusySlotId(null);
    }
  }

  async function restoreSlotDefault(slot: SectionSlot) {
    setBusySlotId(slot.id);
    setError(null);
    setSuccessBanner(null);
    try {
      const res = await fetch(`/api/admin/sections/slots/${slot.id}/restore`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to restore default media.");
      }
      await loadSections(false);
      setSuccessBanner(
        `Restored original default visual for ${slot.sectionLabel} · ${slot.slotLabel}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to restore default.",
      );
    } finally {
      setBusySlotId(null);
    }
  }

  const acceptForSlot =
    pickerSlot?.acceptedKind === "image"
      ? IMAGE_ACCEPT
      : pickerSlot?.acceptedKind === "video"
        ? VIDEO_ACCEPT
        : ANY_ACCEPT;

  const stagedIsProcessing =
    stagedAsset !== null &&
    stagedAsset.kind === "video" &&
    (stagedAsset.status === "uploaded" || stagedAsset.status === "processing");

  const stagedIsFailed = stagedAsset?.status === "failed";

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#182331] sm:text-[1.75rem]">
            Section Manager
          </h1>
          <p className="mt-1 text-sm text-[#667587]">
            Choose a website section, pick any visual slot, and switch between
            images or videos.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSections(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DDE8] bg-white/85 px-3.5 py-2 text-xs font-medium text-[#182331] hover:bg-white"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 text-[#5B6B7E]",
                loading && "animate-spin",
              )}
            />
            <span>Refresh</span>
          </button>

          <Link
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4DDE8] bg-white/85 px-3.5 py-2 text-xs font-medium text-[#182331] hover:bg-white"
          >
            <span>View Website</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#5B6B7E]" />
          </Link>
        </div>
      </div>

      {/* Compact MariaDB Summary Strip (4 clear numbers) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Sections", value: summary.totalSections },
          { label: "Total Slots", value: summary.totalSlots },
          {
            label: "Assigned Slots",
            value: summary.assignedSlots,
            accent: true,
          },
          { label: "Empty Slots", value: summary.emptySlots },
        ].map((stat) => (
          <div
            key={stat.label}
            className="psn-glass-panel flex min-w-0 items-center justify-between gap-2 rounded-2xl px-4 py-3"
          >
            <span className="truncate text-xs font-medium text-[#667587]">
              {stat.label}
            </span>
            <span
              className={cn(
                "shrink-0 font-display text-lg font-semibold tabular-nums",
                stat.accent ? "text-[#1B3A06]" : "text-[#182331]",
              )}
            >
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      {/* Search + Expand/Collapse Toolbar */}
      <div className="psn-glass-panel flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#788695]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sections, visual slots, or filenames..."
            aria-label="Search sections or media slots"
            className="psn-glass-input h-10 w-full rounded-xl pr-3 pl-10 text-xs placeholder:text-[#8A98A8]"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={expandAll}
            className="rounded-xl border border-[#D4DDE8] bg-white/85 px-3 py-2 text-xs font-medium text-[#334357] hover:bg-white hover:text-[#182331]"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="rounded-xl border border-[#D4DDE8] bg-white/85 px-3 py-2 text-xs font-medium text-[#334357] hover:bg-white hover:text-[#182331]"
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* Live Publish Confirmation */}
      {successBanner && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C1E483] bg-[#E8F6CE] px-4 py-3 text-xs font-medium text-[#1B3A06]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#498F00]" />
            <span className="psn-wrap-anywhere">{successBanner}</span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#071607] hover:underline"
            >
              <span>Inspect Site</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              aria-label="Dismiss notification"
              className="text-[#496436] hover:text-[#071607]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-2xl border border-[#F3BFBF] bg-[#FDEAEA] px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span className="psn-wrap-anywhere">{error}</span>
        </div>
      )}

      {/* 8 Expandable Website Section Groups */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 animate-pulse rounded-2xl bg-white/70"
            />
          ))}
        </div>
      ) : filteredSections.length === 0 ? (
        <div className="psn-glass-panel rounded-2xl px-6 py-12 text-center">
          <FolderKanban className="mx-auto h-7 w-7 text-[#788695]" />
          <p className="mt-2.5 text-sm font-semibold text-[#182331]">
            No matching sections or slots
          </p>
          <p className="mt-1 text-xs text-[#788695]">
            Clear your search query to view all 8 website sections.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredSections.map((group) => {
            const isExpanded =
              Boolean(normalizedSearch) || expandedKeys.has(group.sectionKey);

            return (
              <section
                key={group.sectionKey}
                data-admin-section={group.sectionKey}
                className="psn-glass-panel overflow-hidden rounded-[20px]"
              >
                {/* Expandable Section Header */}
                <button
                  type="button"
                  onClick={() => toggleSection(group.sectionKey)}
                  aria-expanded={isExpanded}
                  data-section-toggle={group.sectionKey}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/60 sm:px-5 sm:py-4"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <h2 className="truncate font-display text-[15px] font-semibold text-[#182331] sm:text-base">
                      {group.sectionLabel}
                    </h2>
                    <span className="shrink-0 text-xs text-[#788695] tabular-nums">
                      {group.totalSlots} slot{group.totalSlots === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                        group.configuredSlots > 0
                          ? "bg-[#E8F6CE] text-[#1B3A06]"
                          : "bg-[#E6EDF4] text-[#667587]",
                      )}
                    >
                      {group.configuredSlots} / {group.totalSlots} assigned
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-[#667587] transition-transform duration-200",
                        isExpanded && "rotate-180 text-[#071607]",
                      )}
                    />
                  </div>
                </button>

                {/* Expanded Compact Media Slots Grid */}
                {isExpanded && (
                  <div className="border-t border-[#DCE4EE] bg-[#F5F8FB]/75 p-3.5 sm:p-4">
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                      {group.slots.map((slot) => {
                        const asset = slot.asset;
                        const isBusy = busySlotId === slot.id;
                        const statusMeta = asset
                          ? MEDIA_STATUS_STYLE[asset.status]
                          : null;

                        return (
                          <div
                            key={slot.id}
                            data-admin-slot={`${slot.sectionKey}.${slot.slotKey}`}
                            className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#DCE4EE] bg-white/90 p-3.5 sm:flex-row sm:items-center"
                          >
                            {/* Compact Media Preview Thumbnail */}
                            <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl border border-[#DCE4EE] bg-[#E6EDF4] sm:h-[72px] sm:w-[110px]">
                              {asset ? (
                                asset.kind === "image" ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={`/api/admin/media/${asset.id}/file?variant=original`}
                                    alt={asset.originalFilename}
                                    className="h-full w-full object-cover"
                                    loading="lazy"
                                  />
                                ) : asset.posterRelPath ? (
                                  <>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={`/api/admin/media/${asset.id}/file?variant=poster`}
                                      alt={asset.originalFilename}
                                      className="h-full w-full object-cover"
                                      loading="lazy"
                                    />
                                    <span className="absolute right-1.5 bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#071607]/85 text-[#B7FF00]">
                                      <Play className="ml-0.5 h-2.5 w-2.5 fill-current" />
                                    </span>
                                  </>
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-[#566679]">
                                    <Film className="h-5 w-5 text-[#071607]" />
                                  </div>
                                )
                              ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#788695]">
                                  {slot.acceptedKind === "image" ? (
                                    <ImageIcon className="h-4 w-4" />
                                  ) : (
                                    <Film className="h-4 w-4" />
                                  )}
                                  <span className="text-[10px] font-medium">
                                    Empty
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Slot Info (Overflow-Safe) */}
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h3
                                  title={slot.slotLabel}
                                  className="min-w-0 truncate text-sm font-semibold text-[#182331]"
                                >
                                  {slot.slotLabel}
                                </h3>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold uppercase",
                                    asset?.kind === "video"
                                      ? "bg-[#071607] text-[#B7FF00]"
                                      : asset?.kind === "image"
                                        ? "bg-[#E6EDF4] text-[#334357]"
                                        : "bg-[#EEF2F6] text-[#788695]",
                                  )}
                                >
                                  {asset ? asset.kind : "Fallback"}
                                </span>

                                <span className="text-[#788695]">
                                  {slot.acceptedKind === "any"
                                    ? "Image or Video"
                                    : "Image only"}
                                </span>

                                {statusMeta && (
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                      statusMeta.badgeClass,
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        "h-1.5 w-1.5 rounded-full",
                                        statusMeta.dotClass,
                                      )}
                                    />
                                    {statusMeta.label}
                                  </span>
                                )}
                              </div>

                              <p
                                title={
                                  asset
                                    ? asset.originalFilename
                                    : "Using built-in studio fallback"
                                }
                                className="truncate text-xs text-[#5B6B7E]"
                              >
                                {asset
                                  ? `${asset.originalFilename}${
                                      asset.kind === "video" &&
                                      asset.processedDurationSec
                                        ? ` · ${formatDuration(asset.processedDurationSec)}`
                                        : ""
                                    }`
                                  : "Using default studio surface"}
                              </p>
                            </div>

                            {/* Compact Action Cluster */}
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-end">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openPickerModal(slot)}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#071607] px-3 py-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B] disabled:opacity-60"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-[#B7FF00]" />
                                <span>Change Media</span>
                              </button>

                              <div className="flex items-center gap-1.5">
                                {!slot.isDefault && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void restoreSlotDefault(slot)}
                                    title="Restore default visual"
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#C1E483] bg-[#E8F6CE] px-2.5 py-1 text-[11px] font-semibold text-[#1B3A06] hover:bg-[#D8F0AC] disabled:opacity-60"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Restore</span>
                                  </button>
                                )}

                                {asset && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void clearSlotAssignment(slot)
                                    }
                                    title="Remove media assignment"
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4DDE8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5B6B7E] hover:border-[#F3BFBF] hover:bg-[#FDEAEA] hover:text-[#B91C1C] disabled:opacity-60"
                                  >
                                    <Unlink2 className="h-3 w-3" />
                                    <span>Remove</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* UNIFIED MEDIA PICKER MODAL — viewport-locked, scrollable body, sticky footer */}
      {pickerSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Change media for ${pickerSlot.slotLabel}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#182331]/45 p-3 backdrop-blur-xs sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget) closePickerModal();
          }}
        >
          <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-5xl flex-col overflow-hidden rounded-[22px] border border-[#D4DDE8] bg-[#F6F8FB] shadow-2xl sm:max-h-[calc(100dvh-2.5rem)]">
            {/* Sticky Modal Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#DCE4EE] bg-white px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#071607] px-2 py-0.5 text-[10px] font-semibold text-[#B7FF00]">
                    {pickerSlot.sectionLabel}
                  </span>
                  <span className="text-[11px] font-medium text-[#667587]">
                    {pickerSlot.acceptedKind === "any"
                      ? "Accepts Image or Video"
                      : `Accepts ${pickerSlot.acceptedKind} only`}
                  </span>
                </div>
                <h2 className="mt-1 truncate font-display text-base font-semibold text-[#182331] sm:text-lg">
                  Change Media — {pickerSlot.slotLabel}
                </h2>
              </div>

              <button
                type="button"
                onClick={closePickerModal}
                aria-label="Close media picker"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4DDE8] bg-white text-[#5B6B7E] hover:bg-[#F1F5F9] hover:text-[#182331]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Internally Scrollable Modal Body */}
            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
              {/* Left: Filterable Library OR Upload New Media */}
              <div className="flex min-w-0 flex-col border-b border-[#DCE4EE] p-4 sm:p-5 lg:col-span-7 lg:border-r lg:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {/* All / Images / Videos Filters */}
                  <div className="inline-flex rounded-xl border border-[#D4DDE8] bg-[#E9EEF4] p-1">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "image", label: "Images" },
                        { id: "video", label: "Videos" },
                      ] as const
                    ).map((f) => {
                      const disabled =
                        (pickerSlot.acceptedKind === "image" &&
                          f.id !== "image") ||
                        (pickerSlot.acceptedKind === "video" &&
                          f.id !== "video");
                      const active =
                        pickerMode === "library" && pickerKindFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setPickerMode("library");
                            setPickerKindFilter(f.id);
                          }}
                          className={cn(
                            "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                            active
                              ? "bg-[#071607] font-semibold text-[#F4F5F0]"
                              : "text-[#566679] hover:text-[#182331]",
                          )}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Upload New Media Button */}
                  <button
                    type="button"
                    onClick={() =>
                      setPickerMode((m) =>
                        m === "upload" ? "library" : "upload",
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
                      pickerMode === "upload"
                        ? "bg-[#071607] text-[#B7FF00]"
                        : "border border-[#D4DDE8] bg-white text-[#182331] hover:bg-[#EDF2F7]",
                    )}
                  >
                    <UploadCloud className="h-3.5 w-3.5" />
                    <span>Upload New Media</span>
                  </button>
                </div>

                {pickerError && (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-3 py-2.5 text-xs text-[#991B1B]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                    <span className="psn-wrap-anywhere">{pickerError}</span>
                  </div>
                )}

                {pickerMode === "library" ? (
                  <>
                    <div className="relative mt-3">
                      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#788695]" />
                      <input
                        type="search"
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                        placeholder="Search library by filename..."
                        className="psn-glass-input h-10 w-full rounded-xl pr-3 pl-10 text-xs placeholder:text-[#8A98A8]"
                      />
                    </div>

                    <div className="mt-3.5 min-h-[220px] flex-1">
                      {pickerLoading ? (
                        <div className="flex items-center justify-center py-14">
                          <Loader2 className="h-6 w-6 animate-spin text-[#071607]" />
                        </div>
                      ) : pickerAssets.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#C5D2E0] bg-white/70 px-5 py-12 text-center">
                          <p className="text-sm font-semibold text-[#182331]">
                            No compatible media found
                          </p>
                          <p className="mt-1 text-xs text-[#788695]">
                            Click &ldquo;Upload New Media&rdquo; to upload an{" "}
                            {pickerSlot.acceptedKind === "any"
                              ? "image or video"
                              : pickerSlot.acceptedKind}
                            .
                          </p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                          {pickerAssets.map((asset) => {
                            const isSelected = stagedAsset?.id === asset.id;
                            const isCurrentLive =
                              pickerSlot.assetId === asset.id;
                            const thumb =
                              asset.kind === "image"
                                ? `/api/admin/media/${asset.id}/file?variant=original`
                                : asset.posterRelPath
                                  ? `/api/admin/media/${asset.id}/file?variant=poster`
                                  : null;

                            return (
                              <button
                                key={asset.id}
                                type="button"
                                onClick={() => {
                                  setPickerError(null);
                                  setStagedAsset(asset);
                                  setStagedProgress(
                                    asset.status === "ready"
                                      ? 100
                                      : asset.processingProgress ?? 15,
                                  );
                                }}
                                className={cn(
                                  "group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white text-left transition-all",
                                  isSelected
                                    ? "border-[#071607] ring-2 ring-[#B7FF00]"
                                    : "border-[#DCE4EE] hover:border-[#94A6BA]",
                                )}
                              >
                                <div className="relative aspect-[16/10] w-full bg-[#E3EAF2]">
                                  {thumb ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={thumb}
                                      alt={asset.originalFilename}
                                      className="h-full w-full object-cover"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[#566679]">
                                      <Film className="h-5 w-5 text-[#071607]" />
                                    </div>
                                  )}

                                  <span className="absolute top-1.5 left-1.5 rounded bg-[#182331]/82 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-white">
                                    {asset.kind}
                                  </span>

                                  {asset.kind === "video" &&
                                    asset.processedDurationSec && (
                                      <span className="absolute right-1.5 bottom-1.5 rounded bg-[#071607]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#B7FF00] tabular-nums">
                                        {formatDuration(
                                          asset.processedDurationSec,
                                        )}
                                      </span>
                                    )}

                                  {isSelected && (
                                    <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#071607] text-[#B7FF00]">
                                      <Check className="h-3 w-3" />
                                    </span>
                                  )}

                                  {isCurrentLive && !isSelected && (
                                    <span className="absolute top-1.5 right-1.5 rounded bg-[#E8F6CE] px-1.5 py-0.5 text-[9px] font-semibold text-[#1B3A06]">
                                      Active
                                    </span>
                                  )}
                                </div>

                                <div className="min-w-0 p-2">
                                  <p
                                    title={asset.originalFilename}
                                    className="truncate text-[11px] font-semibold text-[#182331]"
                                  >
                                    {asset.originalFilename}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] text-[#788695] tabular-nums">
                                    {asset.kind === "image" &&
                                    asset.width &&
                                    asset.height
                                      ? `${asset.width}×${asset.height} · ${formatBytes(asset.byteSize)}`
                                      : `${formatBytes(asset.byteSize)} · ${MEDIA_STATUS_STYLE[asset.status].label}`}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="mt-4 flex flex-1 flex-col justify-center">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setModalDragging(true);
                      }}
                      onDragLeave={() => setModalDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setModalDragging(false);
                        const dropped = e.dataTransfer.files?.[0];
                        if (dropped) void handleModalFileUpload(dropped);
                      }}
                      className={cn(
                        "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-colors",
                        modalDragging
                          ? "border-[#071607] bg-[#E8F6CE]/50"
                          : "border-[#C4D1E0] bg-white",
                      )}
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#071607] text-[#B7FF00]">
                        <UploadCloud className="h-5 w-5" />
                      </div>
                      <h3 className="mt-3.5 text-sm font-semibold text-[#182331]">
                        Upload new{" "}
                        {pickerSlot.acceptedKind === "any"
                          ? "image or video"
                          : pickerSlot.acceptedKind}
                      </h3>
                      <p className="mt-1 max-w-sm text-xs text-[#667587]">
                        {pickerSlot.acceptedKind === "image"
                          ? "Accepted: JPG, JPEG, PNG, WebP, AVIF"
                          : `Accepted: JPG, PNG, WebP, AVIF, MP4, MOV, WebM (videos processed to first ${maxClipSeconds}s)`}{" "}
                        · Up to {maxUploadMb} MB.
                      </p>

                      {uploading ? (
                        <div className="mt-5 w-full max-w-xs space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#182331]">
                            <span className="truncate">{uploadFilename}</span>
                            <span className="shrink-0 tabular-nums">
                              {uploadPercent}%
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-[#DCE4EE]">
                            <div
                              className="h-full rounded-full bg-[#071607] transition-all"
                              style={{ width: `${uploadPercent}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => modalFileInputRef.current?.click()}
                          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#071607] px-4 py-2.5 text-xs font-semibold text-[#F4F5F0] hover:bg-[#142D0B]"
                        >
                          <UploadCloud className="h-3.5 w-3.5 text-[#B7FF00]" />
                          <span>Choose File</span>
                        </button>
                      )}

                      <input
                        ref={modalFileInputRef}
                        type="file"
                        accept={acceptForSlot}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleModalFileUpload(file);
                          e.target.value = "";
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Live Preview & Metadata */}
              <div className="flex min-w-0 flex-col bg-[#EEF2F7] p-4 sm:p-5 lg:col-span-5">
                <h3 className="text-[11px] font-semibold tracking-wider text-[#5B6B7E] uppercase">
                  Selected Media Preview
                </h3>

                {stagedAsset ? (
                  <div className="mt-3 space-y-3.5">
                    <div className="overflow-hidden rounded-xl border border-[#D4DDE8] bg-[#10161F]">
                      <div className="relative aspect-[16/10] w-full">
                        {stagedAsset.kind === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`/api/admin/media/${stagedAsset.id}/file?variant=original`}
                            alt={stagedAsset.originalFilename}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <video
                            key={`${stagedAsset.id}-${stagedAsset.status}`}
                            src={`/api/admin/media/${stagedAsset.id}/file?variant=${
                              stagedAsset.processedRelPath
                                ? "processed"
                                : "original"
                            }`}
                            poster={
                              stagedAsset.posterRelPath
                                ? `/api/admin/media/${stagedAsset.id}/file?variant=poster`
                                : undefined
                            }
                            autoPlay
                            muted
                            loop
                            playsInline
                            controls
                            className="h-full w-full bg-black object-contain"
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 rounded-xl border border-[#DCE4EE] bg-white p-3.5 text-xs">
                      <p className="psn-wrap-anywhere font-semibold text-[#182331]">
                        {stagedAsset.originalFilename}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#667587] tabular-nums">
                        <span className="rounded bg-[#071607] px-2 py-0.5 font-semibold text-[#B7FF00] uppercase">
                          {stagedAsset.kind}
                        </span>
                        <span>{formatBytes(stagedAsset.byteSize)}</span>
                        {stagedAsset.width && stagedAsset.height && (
                          <span>
                            · {stagedAsset.width}×{stagedAsset.height}
                          </span>
                        )}
                      </div>

                      {stagedAsset.kind === "video" && (
                        <div className="space-y-2 border-t border-[#E5ECF3] pt-2 text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[#566679] tabular-nums">
                            <span>
                              Original:{" "}
                              {formatDuration(stagedAsset.originalDurationSec)}
                            </span>
                            <span className="font-semibold text-[#1B3A06]">
                              Web Clip:{" "}
                              {stagedAsset.status === "ready"
                                ? formatDuration(
                                    stagedAsset.processedDurationSec,
                                  )
                                : MEDIA_STATUS_STYLE[stagedAsset.status].label}
                            </span>
                          </div>

                          {stagedIsProcessing && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-medium text-[#7A5200]">
                                <span>Processing with FFmpeg...</span>
                                <span className="tabular-nums">
                                  {stagedProgress}%
                                </span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-[#DCE4EE]">
                                <div
                                  className="h-full rounded-full bg-[#071607] transition-all"
                                  style={{
                                    width: `${Math.max(10, stagedProgress)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {stagedIsProcessing ? (
                      <div className="flex items-start gap-2 rounded-xl border border-[#EED27E] bg-[#FEF5D6] px-3 py-2 text-[11px] font-medium text-[#7A5200]">
                        <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
                        <span>
                          Video is being optimized to the first {maxClipSeconds}
                          s H.264 clip + poster. Publish unlocks automatically
                          when ready.
                        </span>
                      </div>
                    ) : stagedIsFailed ? (
                      <div className="flex items-start gap-2 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-3 py-2 text-[11px] font-medium text-[#991B1B]">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Video processing failed. Please upload or select a
                          different asset.
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 rounded-xl border border-[#C1E483] bg-[#E8F6CE] px-3 py-2 text-[11px] font-medium text-[#1B3A06]">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#498F00]" />
                        <span>
                          Ready to publish to{" "}
                          <strong>{pickerSlot.slotLabel}</strong>.
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 flex aspect-[16/10] flex-col items-center justify-center rounded-xl border border-dashed border-[#C5D2E0] bg-white/75 p-5 text-center">
                    <p className="text-xs font-semibold text-[#46566A]">
                      Select an image or video
                    </p>
                    <p className="mt-1 text-[11px] text-[#788695]">
                      Choose from the library or upload a new file to preview
                      here.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Sticky Always-Visible Modal Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[#DCE4EE] bg-white px-4 py-3 sm:px-6">
              <button
                type="button"
                disabled={busySlotId === pickerSlot.id || uploading}
                onClick={closePickerModal}
                className="rounded-xl border border-[#D4DDE8] bg-white px-4 py-2 text-xs font-medium text-[#46566A] hover:bg-[#F1F5F9]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !stagedAsset ||
                  busySlotId === pickerSlot.id ||
                  uploading ||
                  stagedIsProcessing ||
                  stagedIsFailed
                }
                onClick={() => void commitAssignedAsset()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#071607] px-5 py-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busySlotId === pickerSlot.id ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B7FF00]" />
                    <span>Publishing...</span>
                  </>
                ) : stagedIsProcessing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B7FF00]" />
                    <span>Processing Video ({stagedProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#B7FF00]" />
                    <span>Save & Publish</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

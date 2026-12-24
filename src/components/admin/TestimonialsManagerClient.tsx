"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Images,
  Loader2,
  MessageSquareQuote,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type {
  TestimonialCategory,
  TestimonialMarqueeRow,
} from "@/db/schema/testimonials";
import {
  formatReviewerMeta,
  getReviewerInitials,
  TESTIMONIAL_CATEGORIES,
  TESTIMONIAL_MARQUEE_ROWS,
} from "@/lib/testimonials";
import { uploadFileWithProgress } from "@/lib/admin-upload";
import { cn } from "@/lib/cn";

interface ProfileMediaRef {
  id: number;
  publicId: string;
  originalFilename: string;
  width: number | null;
  height: number | null;
  byteSize: number;
  mimeType: string;
}

interface AdminTestimonialItem {
  id: number;
  sourceKey: string | null;
  reviewerName: string;
  reviewerRole: string;
  companyName: string;
  reviewText: string;
  category: TestimonialCategory;
  rating: number;
  profileMediaId: number | null;
  marqueeRow: TestimonialMarqueeRow;
  displayOrder: number;
  isActive: boolean;
  isFeatured: boolean;
  isPlaceholder: boolean;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
  profileMedia: ProfileMediaRef | null;
}

interface TestimonialsSummary {
  total: number;
  published: number;
  hidden: number;
  withProfileImage: number;
  placeholders: number;
}

interface LibraryImageItem {
  id: number;
  publicId: string;
  originalFilename: string;
  width: number | null;
  height: number | null;
  byteSize: number;
  mimeType: string;
}

interface TestimonialFormState {
  reviewerName: string;
  reviewerRole: string;
  companyName: string;
  reviewText: string;
  category: TestimonialCategory;
  rating: number;
  profileMediaId: number | null;
  profileMedia: ProfileMediaRef | null;
  marqueeRow: TestimonialMarqueeRow;
  displayOrder: string;
  isActive: boolean;
  isFeatured: boolean;
  isPlaceholder: boolean;
  isVerified: boolean;
}

const IMAGE_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif";

const ROW_SHORT_LABELS: Record<TestimonialMarqueeRow, string> = {
  auto: "Auto",
  row_1: "Row 1",
  row_2: "Row 2",
  row_3: "Row 3",
};

function createEmptyForm(nextOrder: number): TestimonialFormState {
  return {
    reviewerName: "",
    reviewerRole: "",
    companyName: "",
    reviewText: "",
    category: "Brand Film",
    rating: 5,
    profileMediaId: null,
    profileMedia: null,
    marqueeRow: "auto",
    displayOrder: String(nextOrder),
    isActive: true,
    isFeatured: false,
    isPlaceholder: false,
    isVerified: false,
  };
}

function formFromItem(item: AdminTestimonialItem): TestimonialFormState {
  return {
    reviewerName: item.reviewerName,
    reviewerRole: item.reviewerRole,
    companyName: item.companyName,
    reviewText: item.reviewText,
    category: item.category,
    rating: Math.max(1, Math.min(5, item.rating)),
    profileMediaId: item.profileMediaId,
    profileMedia: item.profileMedia,
    marqueeRow: item.marqueeRow,
    displayOrder: String(item.displayOrder),
    isActive: item.isActive,
    isFeatured: item.isFeatured,
    isPlaceholder: item.isPlaceholder,
    isVerified: item.isVerified && !item.isPlaceholder,
  };
}

export function TestimonialsManagerClient() {
  const [items, setItems] = useState<AdminTestimonialItem[]>([]);
  const [summary, setSummary] = useState<TestimonialsSummary>({
    total: 0,
    published: 0,
    hidden: 0,
    withProfileImage: 0,
    placeholders: 0,
  });
  const [maxUploadMb, setMaxUploadMb] = useState(500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "hidden">("all");
  const [rowFilter, setRowFilter] = useState<string>("all");

  // Add / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminTestimonialItem | null>(
    null,
  );
  const [form, setForm] = useState<TestimonialFormState>(() =>
    createEmptyForm(1),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Profile Photo Upload / Media Library Picker inside Modal
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryImages, setLibraryImages] = useState<LibraryImageItem[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<AdminTestimonialItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadTestimonials = useCallback(
    async (showSpinner = true) => {
      if (showSpinner) setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (searchQuery.trim()) params.set("q", searchQuery.trim());
        if (categoryFilter !== "all") params.set("category", categoryFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);
        if (rowFilter !== "all") params.set("row", rowFilter);

        const res = await fetch(
          `/api/admin/testimonials?${params.toString()}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          items?: AdminTestimonialItem[];
          summary?: TestimonialsSummary;
          config?: { maxUploadMb: number };
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? "Failed to load testimonials.");
        }
        setItems(data.items ?? []);
        if (data.summary) setSummary(data.summary);
        if (data.config) setMaxUploadMb(data.config.maxUploadMb);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load testimonials.",
        );
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [categoryFilter, rowFilter, searchQuery, statusFilter],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadTestimonials(true);
    }, 120);
    return () => clearTimeout(timer);
  }, [loadTestimonials]);

  const loadLibraryImages = useCallback(async (q: string) => {
    setLibraryLoading(true);
    try {
      const params = new URLSearchParams({ kind: "image" });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/media?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: LibraryImageItem[] };
      setLibraryImages(data.items ?? []);
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!libraryOpen) return;
    const timer = setTimeout(() => {
      void loadLibraryImages(libraryQuery);
    }, 120);
    return () => clearTimeout(timer);
  }, [libraryOpen, libraryQuery, loadLibraryImages]);

  useEffect(() => {
    if (!modalOpen && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (deleteTarget && !deleting) {
        setDeleteTarget(null);
        return;
      }
      if (modalOpen && !saving && !uploadingPhoto) {
        setModalOpen(false);
        setLibraryOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, deleting, modalOpen, saving, uploadingPhoto]);

  function openAddModal() {
    const nextOrder =
      items.reduce((max, item) => Math.max(max, item.displayOrder), 0) + 1;
    setEditingItem(null);
    setForm(createEmptyForm(nextOrder));
    setFormError(null);
    setLibraryOpen(false);
    setLibraryQuery("");
    setModalOpen(true);
  }

  function openEditModal(item: AdminTestimonialItem) {
    setEditingItem(item);
    setForm(formFromItem(item));
    setFormError(null);
    setLibraryOpen(false);
    setLibraryQuery("");
    setModalOpen(true);
  }

  function closeEditorModal() {
    if (saving || uploadingPhoto) return;
    setModalOpen(false);
    setLibraryOpen(false);
    setFormError(null);
  }

  async function handlePhotoUpload(file: File) {
    setFormError(null);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!["jpg", "jpeg", "png", "webp", "avif"].includes(ext)) {
      setFormError(
        "Reviewer profile pictures accept image files only (JPG, PNG, WebP, AVIF).",
      );
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setFormError(`Image exceeds the ${maxUploadMb} MB upload limit.`);
      return;
    }

    setUploadingPhoto(true);
    setUploadPercent(0);

    const res = await uploadFileWithProgress(
      "/api/admin/media/upload",
      file,
      (ev) => setUploadPercent(ev.percent),
    );

    setUploadingPhoto(false);

    if (!res.ok) {
      setFormError(res.error ?? "Failed to upload profile image.");
      return;
    }

    const asset = res.data.asset as ProfileMediaRef | undefined;
    if (asset?.id) {
      setForm((prev) => ({
        ...prev,
        profileMediaId: asset.id,
        profileMedia: asset,
      }));
      setLibraryOpen(false);
    }
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = form.reviewerName.trim();
    const trimmedText = form.reviewText.trim();
    const parsedOrder = Number.parseInt(form.displayOrder, 10);

    if (trimmedName.length < 2) {
      setFormError("Reviewer name must be at least 2 characters.");
      return;
    }
    if (trimmedText.length < 15) {
      setFormError("Review text must be at least 15 characters.");
      return;
    }
    if (trimmedText.length > 600) {
      setFormError("Review text cannot exceed 600 characters.");
      return;
    }
    if (!Number.isFinite(parsedOrder) || parsedOrder < 0 || parsedOrder > 9999) {
      setFormError("Display order must be a number between 0 and 9999.");
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const payload = {
        reviewerName: trimmedName,
        reviewerRole: form.reviewerRole.trim(),
        companyName: form.companyName.trim(),
        reviewText: trimmedText,
        category: form.category,
        rating: form.rating,
        profileMediaId: form.profileMediaId,
        marqueeRow: form.marqueeRow,
        displayOrder: parsedOrder,
        isActive: form.isActive,
        isFeatured: form.isFeatured,
        isPlaceholder: form.isPlaceholder,
        isVerified: form.isPlaceholder ? false : form.isVerified,
      };

      const url = editingItem
        ? `/api/admin/testimonials/${editingItem.id}`
        : "/api/admin/testimonials";
      const method = editingItem ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to save testimonial.");
      }

      setModalOpen(false);
      setLibraryOpen(false);
      await loadTestimonials(false);
      setNotice(
        editingItem
          ? `Updated testimonial from "${trimmedName}". Public marquee refreshed.`
          : `Added testimonial from "${trimmedName}". Public marquee refreshed.`,
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Unable to save testimonial.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickToggleVisibility(item: AdminTestimonialItem) {
    setTogglingId(item.id);
    setError(null);
    setNotice(null);
    try {
      const nextActive = !item.isActive;
      const res = await fetch(`/api/admin/testimonials/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to update visibility.");
      }
      await loadTestimonials(false);
      setNotice(
        nextActive
          ? `Published "${item.reviewerName}" to the public marquee.`
          : `Hidden "${item.reviewerName}" from the public marquee.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to toggle visibility.",
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/admin/testimonials/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to delete testimonial.");
      }
      const deletedName = deleteTarget.reviewerName;
      if (editingItem?.id === deleteTarget.id) {
        setModalOpen(false);
        setEditingItem(null);
      }
      setDeleteTarget(null);
      await loadTestimonials(false);
      setNotice(
        `Deleted "${deletedName}". Any attached profile image remains safely in Media Library.`,
      );
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete testimonial.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const previewInitials = getReviewerInitials(form.reviewerName || "PS");

  return (
    <div className="min-w-0 space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#788695] uppercase">
            Review Marquee CMS
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.025em] text-[#182331] sm:text-[1.85rem]">
            Testimonials
          </h1>
          <p className="mt-1 text-sm text-[#5A6A7C]">
            Manage client reviews, profile photos, star ratings, row placement,
            and live visibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadTestimonials(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#182331]/10 bg-white/85 px-3.5 py-2 text-xs font-medium text-[#182331] hover:bg-white"
          >
            <RefreshCw
              className={cn(
                "h-3.5 w-3.5 text-[#5A6A7C]",
                loading && "animate-spin",
              )}
            />
            <span>Refresh</span>
          </button>

          <Link
            href="/#reviews"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#182331]/10 bg-white/85 px-3.5 py-2 text-xs font-medium text-[#182331] hover:bg-white"
          >
            <span>View Live</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#5A6A7C]" />
          </Link>

          <button
            type="button"
            data-add-testimonial-btn
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-full bg-[#071607] py-1.5 pr-4 pl-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B7FF00] text-[#071607]">
              <Plus className="h-3.5 w-3.5" />
            </span>
            <span>Add Testimonial</span>
          </button>
        </div>
      </div>

      {/* Four Live MariaDB Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Testimonials", value: summary.total },
          { label: "Published", value: summary.published, accent: true },
          { label: "Draft / Hidden", value: summary.hidden },
          { label: "Profile Images Added", value: summary.withProfileImage },
        ].map((stat) => (
          <div
            key={stat.label}
            className="psn-glass-panel flex min-w-0 items-center justify-between gap-2 rounded-2xl px-4 py-3"
          >
            <span className="truncate text-xs font-medium text-[#647486]">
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

      {/* Placeholder Clarity Notice */}
      {summary.placeholders > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7D8A8] bg-[#FCF7E3]/90 px-4 py-2.5 text-xs text-[#6B4E08]">
          <span className="psn-wrap-anywhere">
            <strong>{summary.placeholders}</strong> imported placeholder{" "}
            {summary.placeholders === 1 ? "entry is" : "entries are"} clearly
            tagged below. Edit them with real client feedback, hide drafts, or
            delete them anytime. Placeholder entries are never shown as verified
            clients.
          </span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="psn-glass-panel flex flex-col gap-3 rounded-[18px] p-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#788695]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reviewer, company, or quote..."
            aria-label="Search testimonials"
            className="psn-glass-input h-9 w-full rounded-full pr-4 pl-9 text-xs placeholder:text-[#8E9CAC]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#182331]/10 bg-[#E6EDF4]/85 p-0.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "published", label: "Published" },
                { id: "hidden", label: "Hidden" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                  statusFilter === tab.id
                    ? "bg-[#071607] font-semibold text-[#F4F5F0]"
                    : "text-[#5A6A7C] hover:text-[#182331]",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="psn-glass-input h-9 rounded-full px-3.5 text-xs font-medium text-[#182331]"
          >
            <option value="all">All Categories</option>
            {TESTIMONIAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by marquee row"
            value={rowFilter}
            onChange={(e) => setRowFilter(e.target.value)}
            className="psn-glass-input h-9 rounded-full px-3.5 text-xs font-medium text-[#182331]"
          >
            <option value="all">All Rows</option>
            {TESTIMONIAL_MARQUEE_ROWS.map((row) => (
              <option key={row.value} value={row.value}>
                {row.shortLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Status Banners */}
      {notice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C1E483] bg-[#E8F6CE] px-4 py-2.5 text-xs font-medium text-[#1B3A06]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#498F00]" />
            <span className="psn-wrap-anywhere">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="text-[#496436] hover:text-[#071607]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#F3BFBF] bg-[#FDEAEA] px-4 py-3 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
          <span className="psn-wrap-anywhere">{error}</span>
        </div>
      )}

      {/* Testimonials List */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-[20px] bg-white/65"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="psn-glass-panel flex flex-col items-center justify-center rounded-[22px] px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6EDF4] text-[#5A6A7C]">
            <MessageSquareQuote className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-[#182331]">
            No testimonials match your filter
          </h2>
          <p className="mt-1 max-w-sm text-xs text-[#788695]">
            Clear your search/category filters or add a new client testimonial.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#071607] px-4 py-2 text-xs font-semibold text-[#F4F5F0]"
          >
            <Plus className="h-3.5 w-3.5 text-[#B7FF00]" />
            <span>Add Testimonial</span>
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const { role, company } = formatReviewerMeta(
              item.reviewerRole,
              item.companyName,
            );
            const metaLine =
              role && company
                ? `${role} · ${company}`
                : role || company || "No role / company set";
            const initials = getReviewerInitials(item.reviewerName);
            const isToggling = togglingId === item.id;

            return (
              <article
                key={item.id}
                data-testimonial-admin-row={item.id}
                className="psn-glass-panel flex min-w-0 flex-col gap-3 rounded-[20px] p-4 transition-colors hover:bg-white/90 lg:flex-row lg:items-center lg:gap-4"
              >
                {/* Avatar + Identity + Quote Excerpt */}
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[#182331]/12 bg-[#EDF2F7]">
                    {item.profileMedia ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/admin/media/${item.profileMedia.id}/file?variant=original`}
                        alt={item.reviewerName}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center font-display text-xs font-semibold text-[#182331]">
                        {initials}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2
                        title={item.reviewerName}
                        className="min-w-0 truncate font-display text-sm font-semibold text-[#182331]"
                      >
                        {item.reviewerName}
                      </h2>

                      {item.isVerified && !item.isPlaceholder && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E8F6CE] px-2 py-0.5 text-[10px] font-semibold text-[#1B3A06]">
                          <BadgeCheck className="h-3 w-3 text-[#24500B]" />
                          <span>Verified</span>
                        </span>
                      )}

                      {item.isPlaceholder && (
                        <span className="shrink-0 rounded-full border border-[#E7D8A8] bg-[#FCF7E3] px-2 py-0.5 text-[10px] font-semibold text-[#7A5200]">
                          Placeholder
                        </span>
                      )}

                      <span className="shrink-0 rounded-full bg-[#EDF2F7] px-2 py-0.5 text-[10px] font-semibold text-[#47586B]">
                        {item.category}
                      </span>
                    </div>

                    <p
                      title={metaLine}
                      className="mt-0.5 truncate text-xs text-[#647486]"
                    >
                      {metaLine}
                    </p>

                    <p className="psn-wrap-anywhere mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#344456]">
                      &ldquo;{item.reviewText}&rdquo;
                    </p>
                  </div>
                </div>

                {/* Metadata & Actions */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-[#182331]/8 pt-3 lg:flex-nowrap lg:justify-end lg:border-t-0 lg:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Star rating */}
                    <span
                      className="inline-flex items-center gap-0.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#182331] ring-1 ring-[#182331]/8 tabular-nums"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      <Star className="h-3 w-3 fill-[#B7FF00] text-[#24500B]/55" />
                      <span>{item.rating}.0</span>
                    </span>

                    {/* Row & Order */}
                    <span className="rounded-full bg-[#EDF2F7] px-2.5 py-1 text-[11px] font-medium text-[#47586B] tabular-nums">
                      {ROW_SHORT_LABELS[item.marqueeRow]} · #{item.displayOrder}
                    </span>

                    {/* Quick Publish / Hide Toggle */}
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => void handleQuickToggleVisibility(item)}
                      title={
                        item.isActive
                          ? "Click to hide from public marquee"
                          : "Click to publish to public marquee"
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60",
                        item.isActive
                          ? "bg-[#E8F6CE] text-[#1B3A06] hover:bg-[#DCF1B6]"
                          : "bg-[#EAEFF5] text-[#647486] hover:bg-[#DDE5EE]",
                      )}
                    >
                      {item.isActive ? (
                        <Eye className="h-3 w-3" />
                      ) : (
                        <EyeOff className="h-3 w-3" />
                      )}
                      <span>{item.isActive ? "Published" : "Hidden"}</span>
                    </button>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#071607] px-3.5 py-1.5 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B]"
                    >
                      <Pencil className="h-3 w-3 text-[#B7FF00]" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(item);
                      }}
                      aria-label={`Delete testimonial from ${item.reviewerName}`}
                      title="Delete testimonial"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#182331]/10 bg-white text-[#788695] transition-colors hover:border-[#F3BFBF] hover:bg-[#FDEAEA] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT TESTIMONIAL MODAL — viewport-safe with sticky header & footer */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingItem ? "Edit testimonial" : "Add testimonial"}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditorModal();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#182331]/45 p-3 backdrop-blur-xs sm:p-5"
        >
          <form
            onSubmit={handleSave}
            className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-[22px] border border-white/90 bg-[#F6F8FB] shadow-2xl sm:max-h-[calc(100dvh-2.5rem)]"
          >
            {/* Sticky Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCE4EE] bg-white px-4 py-3.5 sm:px-6">
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-semibold text-[#182331] sm:text-lg">
                  {editingItem ? "Edit Testimonial" : "Add Testimonial"}
                </h2>
                <p className="mt-0.5 text-xs text-[#647486]">
                  Changes save to MariaDB and update the public Review Marquee
                  immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditorModal}
                aria-label="Close testimonial editor"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D4DDE8] bg-white text-[#5A6A7C] hover:text-[#182331]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#F3BFBF] bg-[#FDEAEA] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  <span className="psn-wrap-anywhere">{formError}</span>
                </div>
              )}

              {/* 1. Profile Picture */}
              <div className="rounded-2xl border border-[#DCE4EE] bg-white p-4">
                <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#D4DDE8] bg-[#EFF2EA]">
                    {form.profileMedia ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`/api/admin/media/${form.profileMedia.id}/file?variant=original`}
                        alt={form.reviewerName || "Profile preview"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center font-display text-sm font-semibold text-[#071607]">
                        {previewInitials}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#182331]">
                      Reviewer Profile Picture{" "}
                      <span className="font-normal text-[#788695]">
                        (Optional · Images only)
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#647486]">
                      {form.profileMedia
                        ? form.profileMedia.originalFilename
                        : "No photo selected — initials avatar will appear on the public card."}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#071607] px-3 py-1.5 text-[11px] font-semibold text-[#F4F5F0] hover:bg-[#142D0B] disabled:opacity-60"
                      >
                        <UploadCloud className="h-3.5 w-3.5 text-[#B7FF00]" />
                        <span>
                          {uploadingPhoto
                            ? `Uploading ${uploadPercent}%`
                            : form.profileMedia
                              ? "Upload Replacement"
                              : "Upload Photo"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setLibraryOpen((o) => !o)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors",
                          libraryOpen
                            ? "border-[#071607] bg-[#E8F6CE] text-[#1B3A06]"
                            : "border-[#D4DDE8] bg-white text-[#182331] hover:bg-[#F4F7FB]",
                        )}
                      >
                        <Images className="h-3.5 w-3.5" />
                        <span>Select from Library</span>
                      </button>

                      {form.profileMediaId !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              profileMediaId: null,
                              profileMedia: null,
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#F3BFBF] bg-[#FDEAEA] px-3 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FBD7D7]"
                        >
                          <X className="h-3 w-3" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <input
                  ref={photoInputRef}
                  type="file"
                  accept={IMAGE_ACCEPT}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handlePhotoUpload(file);
                    e.target.value = "";
                  }}
                />

                {/* Inline Image-Only Media Library Selector */}
                {libraryOpen && (
                  <div className="mt-3.5 border-t border-[#E5ECF3] pt-3.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#788695]" />
                      <input
                        type="search"
                        value={libraryQuery}
                        onChange={(e) => setLibraryQuery(e.target.value)}
                        placeholder="Search Media Library images..."
                        className="psn-glass-input h-9 w-full rounded-xl pr-3 pl-8 text-xs"
                      />
                    </div>

                    {libraryLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-5 w-5 animate-spin text-[#071607]" />
                      </div>
                    ) : libraryImages.length === 0 ? (
                      <div className="mt-3 rounded-xl border border-dashed border-[#C5D2E0] py-6 text-center text-xs text-[#788695]">
                        <ImageIcon className="mx-auto mb-1.5 h-5 w-5" />
                        No images found in Media Library.
                      </div>
                    ) : (
                      <div className="mt-3 grid max-h-48 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                        {libraryImages.map((img) => {
                          const selected = form.profileMediaId === img.id;
                          return (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => {
                                setForm((prev) => ({
                                  ...prev,
                                  profileMediaId: img.id,
                                  profileMedia: img,
                                }));
                                setLibraryOpen(false);
                              }}
                              className={cn(
                                "group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-[#F6F8FB] text-left transition-all",
                                selected
                                  ? "border-[#071607] ring-2 ring-[#B7FF00]"
                                  : "border-[#DCE4EE] hover:border-[#94A6BA]",
                              )}
                            >
                              <div className="relative aspect-square w-full bg-[#DCE4EE]">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`/api/admin/media/${img.id}/file?variant=original`}
                                  alt={img.originalFilename}
                                  className="h-full w-full object-cover"
                                  loading="lazy"
                                />
                                {selected && (
                                  <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#071607] text-[#B7FF00]">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                              <p
                                title={img.originalFilename}
                                className="truncate px-1.5 py-1 text-[10px] font-medium text-[#182331]"
                              >
                                {img.originalFilename}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. Reviewer Identity */}
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="testimonial-name"
                    className="block text-xs font-semibold text-[#47586B]"
                  >
                    Reviewer Name *
                  </label>
                  <input
                    id="testimonial-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={140}
                    value={form.reviewerName}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        reviewerName: e.target.value,
                      }))
                    }
                    placeholder="Enter client name"
                    className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="testimonial-role"
                      className="block text-xs font-semibold text-[#47586B]"
                    >
                      Designation
                    </label>
                    <input
                      id="testimonial-role"
                      type="text"
                      maxLength={140}
                      value={form.reviewerRole}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          reviewerRole: e.target.value,
                        }))
                      }
                      placeholder="e.g. Founder, Marketing Director"
                      className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                    />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="testimonial-company"
                      className="block text-xs font-semibold text-[#47586B]"
                    >
                      Company Name
                    </label>
                    <input
                      id="testimonial-company"
                      type="text"
                      maxLength={160}
                      value={form.companyName}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          companyName: e.target.value,
                        }))
                      }
                      placeholder="Enter company or brand"
                      className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Review Text */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="testimonial-text"
                    className="block text-xs font-semibold text-[#47586B]"
                  >
                    Review Text *
                  </label>
                  <span
                    className={cn(
                      "text-[11px] tabular-nums",
                      form.reviewText.trim().length > 600 ||
                        (form.reviewText.length > 0 &&
                          form.reviewText.trim().length < 15)
                        ? "font-semibold text-[#B91C1C]"
                        : "text-[#788695]",
                    )}
                  >
                    {form.reviewText.trim().length} / 600 (min 15)
                  </span>
                </div>
                <textarea
                  id="testimonial-text"
                  rows={4}
                  required
                  minLength={15}
                  maxLength={600}
                  value={form.reviewText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, reviewText: e.target.value }))
                  }
                  placeholder="Write the client testimonial quotation..."
                  className="psn-glass-input w-full rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
                />
              </div>

              {/* 4. Category, Rating, Row, Display Order */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="testimonial-category"
                    className="block text-xs font-semibold text-[#47586B]"
                  >
                    Category
                  </label>
                  <select
                    id="testimonial-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        category: e.target.value as TestimonialCategory,
                      }))
                    }
                    className="psn-glass-input h-10 w-full rounded-xl px-3 text-sm"
                  >
                    {TESTIMONIAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <span className="block text-xs font-semibold text-[#47586B]">
                    Star Rating
                  </span>
                  <div className="flex h-10 items-center gap-1 rounded-xl border border-[#182331]/12 bg-white px-3">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Set rating to ${star} star${star === 1 ? "" : "s"}`}
                        onClick={() =>
                          setForm((prev) => ({ ...prev, rating: star }))
                        }
                        className="rounded-md p-1 transition-transform hover:scale-110"
                      >
                        <Star
                          className={cn(
                            "h-4 w-4",
                            star <= form.rating
                              ? "fill-[#B7FF00] text-[#24500B]"
                              : "fill-[#E5E9F0] text-[#CBD5E1]",
                          )}
                        />
                      </button>
                    ))}
                    <span className="ml-auto text-xs font-semibold text-[#47586B] tabular-nums">
                      {form.rating} / 5
                    </span>
                  </div>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="testimonial-row"
                    className="block text-xs font-semibold text-[#47586B]"
                  >
                    Marquee Row
                  </label>
                  <select
                    id="testimonial-row"
                    value={form.marqueeRow}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        marqueeRow: e.target.value as TestimonialMarqueeRow,
                      }))
                    }
                    className="psn-glass-input h-10 w-full rounded-xl px-3 text-sm"
                  >
                    {TESTIMONIAL_MARQUEE_ROWS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="testimonial-order"
                    className="block text-xs font-semibold text-[#47586B]"
                  >
                    Display Order
                  </label>
                  <input
                    id="testimonial-order"
                    type="number"
                    min={0}
                    max={9999}
                    required
                    value={form.displayOrder}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        displayOrder: e.target.value,
                      }))
                    }
                    className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* 5. Visibility & Truthfulness Controls */}
              <div className="space-y-3 rounded-2xl border border-[#DCE4EE] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#182331]">
                    Visibility
                  </span>
                  <div className="inline-flex rounded-full border border-[#D4DDE8] bg-[#EDF2F7] p-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, isActive: true }))
                      }
                      className={cn(
                        "rounded-full px-3.5 py-1 text-xs font-semibold transition-colors",
                        form.isActive
                          ? "bg-[#071607] text-[#B7FF00]"
                          : "text-[#5A6A7C] hover:text-[#182331]",
                      )}
                    >
                      Published
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, isActive: false }))
                      }
                      className={cn(
                        "rounded-full px-3.5 py-1 text-xs font-semibold transition-colors",
                        !form.isActive
                          ? "bg-[#071607] text-[#F4F5F0]"
                          : "text-[#5A6A7C] hover:text-[#182331]",
                      )}
                    >
                      Hidden / Draft
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t border-[#E5ECF3] pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#344456]">
                    <input
                      type="checkbox"
                      checked={form.isPlaceholder}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setForm((prev) => ({
                          ...prev,
                          isPlaceholder: checked,
                          isVerified: checked ? false : prev.isVerified,
                        }));
                      }}
                      className="h-4 w-4 rounded border-[#CBD5E1] accent-[#071607]"
                    />
                    <span>Placeholder / demo entry</span>
                  </label>

                  <label
                    className={cn(
                      "inline-flex items-center gap-2 text-xs",
                      form.isPlaceholder
                        ? "cursor-not-allowed text-[#94A3B8]"
                        : "cursor-pointer text-[#344456]",
                    )}
                  >
                    <input
                      type="checkbox"
                      disabled={form.isPlaceholder}
                      checked={!form.isPlaceholder && form.isVerified}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          isVerified: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-[#CBD5E1] accent-[#071607]"
                    />
                    <span>Verified client badge</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#DCE4EE] bg-white px-4 py-3 sm:px-6">
              <div>
                {editingItem && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(editingItem);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F3BFBF] bg-[#FDEAEA] px-3.5 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FBD7D7] disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving || uploadingPhoto}
                  onClick={closeEditorModal}
                  className="rounded-full border border-[#D4DDE8] bg-white px-4 py-2 text-xs font-medium text-[#47586B] hover:bg-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPhoto}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#071607] px-5 py-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B] disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B7FF00]" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#B7FF00]" />
                      <span>
                        {editingItem ? "Save Changes" : "Save Testimonial"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm testimonial deletion"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#182331]/45 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[22px] border border-white/90 bg-[#F7F9FC] p-5 shadow-2xl sm:p-6">
            <h2 className="font-display text-lg font-semibold text-[#182331]">
              Delete testimonial?
            </h2>
            <p className="mt-2 text-sm text-[#5A6A7C]">
              This permanently removes the testimonial from{" "}
              <span className="psn-wrap-anywhere font-semibold text-[#182331]">
                {deleteTarget.reviewerName}
              </span>
              . Any profile image attached to it remains safely in your Media
              Library.
            </p>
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
                className="rounded-full border border-[#D4DDE8] bg-white px-4 py-2 text-xs font-medium text-[#35495E] hover:bg-[#EDF2F7]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-full bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete Testimonial"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

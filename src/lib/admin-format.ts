import type { MediaStatus } from "@/db/schema";

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** exponent;
  return `${value >= 100 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "—";
  const totalSec = Math.round(seconds * 10) / 10;
  if (totalSec < 60) {
    return `${totalSec.toFixed(totalSec % 1 === 0 ? 0 : 1)}s`;
  }
  const mins = Math.floor(totalSec / 60);
  const rem = Math.round(totalSec % 60);
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}

export function formatAdminDate(input: Date | string | null | undefined): string {
  if (!input) return "—";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatAdminDateTime(
  input: Date | string | null | undefined,
): string {
  if (!input) return "—";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export const MEDIA_STATUS_STYLE: Record<
  MediaStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  uploaded: {
    label: "Uploaded",
    badgeClass:
      "bg-[#E6EEF7]/90 text-[#354B63] border border-[#C6D5E6]",
    dotClass: "bg-[#64748B]",
  },
  processing: {
    label: "Processing",
    badgeClass:
      "bg-[#FEF5D6]/95 text-[#7A5200] border border-[#EED27E]",
    dotClass: "bg-[#EAB308] animate-pulse",
  },
  ready: {
    label: "Ready",
    badgeClass:
      "bg-[#E8F6CE]/95 text-[#1B3A06] border border-[#C1E483]",
    dotClass: "bg-[#65B300]",
  },
  failed: {
    label: "Failed",
    badgeClass:
      "bg-[#FDEAEA]/95 text-[#991B1B] border border-[#F3BFBF]",
    dotClass: "bg-[#EF4444]",
  },
};

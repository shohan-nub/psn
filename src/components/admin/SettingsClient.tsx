"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Database,
  HardDrive,
  Lock,
  Save,
  SlidersHorizontal,
  User,
} from "lucide-react";
import type { DatabaseHealth } from "@/db/client";
import type { SafeFfmpegDiagnostics } from "@/server/media/ffmpeg";
import { formatAdminDateTime } from "@/lib/admin-format";
import { cn } from "@/lib/cn";

export interface SettingsInitialData {
  profile: {
    id: number;
    name: string;
    email: string;
    role: string;
    lastLoginAt: string | null;
    createdAt: string;
  };
  mediaConfig: {
    maxUploadMb: number;
    maxVideoClipSeconds: number;
    acceptedImageExtensions: readonly string[];
    acceptedVideoExtensions: readonly string[];
  };
  storage: {
    root: string;
    subdirectories: readonly string[];
  };
  database: DatabaseHealth;
  ffmpeg: SafeFfmpegDiagnostics;
}

export function SettingsClient({ initial }: { initial: SettingsInitialData }) {
  const router = useRouter();

  const [name, setName] = useState(initial.profile.name);
  const [email, setEmail] = useState(initial.profile.email);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const [maxUploadMb, setMaxUploadMb] = useState(
    String(initial.mediaConfig.maxUploadMb),
  );
  const [maxVideoClipSeconds, setMaxVideoClipSeconds] = useState(
    String(initial.mediaConfig.maxVideoClipSeconds),
  );
  const [mediaSaving, setMediaSaving] = useState(false);
  const [mediaMsg, setMediaMsg] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/admin/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to update profile.");
      }
      setProfileMsg({ type: "ok", text: "Admin profile updated in MariaDB." });
      router.refresh();
    } catch (err) {
      setProfileMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Update failed.",
      });
    } finally {
      setProfileSaving(false);
    }
  }

  async function savePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordSaving(true);
    setPasswordMsg(null);
    try {
      const res = await fetch("/api/admin/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to update password.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg({
        type: "ok",
        text: "Password updated with Argon2id. Other active sessions were signed out.",
      });
    } catch (err) {
      setPasswordMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Password update failed.",
      });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function saveMediaConfig(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMediaSaving(true);
    setMediaMsg(null);
    try {
      const parsedMaxMb = Number.parseInt(maxUploadMb, 10);
      const parsedClipSec = Number.parseInt(maxVideoClipSeconds, 10);

      const res = await fetch("/api/admin/settings/media", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxUploadMb: parsedMaxMb,
          maxVideoClipSeconds: parsedClipSec,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to save media configuration.");
      }
      setMediaMsg({
        type: "ok",
        text: "Upload and video processing configuration saved.",
      });
      router.refresh();
    } catch (err) {
      setMediaMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setMediaSaving(false);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-wider text-[#788695] uppercase">
          CMS Administration
        </p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-[-0.025em] text-[#182331] sm:text-[1.85rem]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#5A6A7C]">
          Manage your administrator account, upload limits, FFmpeg processing
          duration, and local storage runtime.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Column: Account & Password */}
        <div className="min-w-0 space-y-5 xl:col-span-6">
          {/* Admin Profile */}
          <section className="psn-glass-panel min-w-0 rounded-[22px] p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3 border-b border-[#182331]/8 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#071607] text-[#B7FF00]">
                <User className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-[#182331]">
                  Admin Profile
                </h2>
                <p className="truncate text-xs text-[#788695]">
                  Role: {initial.profile.role} · Last login:{" "}
                  {formatAdminDateTime(initial.profile.lastLoginAt)}
                </p>
              </div>
            </div>

            <form onSubmit={saveProfile} className="mt-4 space-y-4">
              {profileMsg && (
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                    profileMsg.type === "ok"
                      ? "border-[#C1E483] bg-[#E8F6CE] text-[#1B3A06]"
                      : "border-[#F3BFBF] bg-[#FDEAEA] text-[#991B1B]",
                  )}
                >
                  {profileMsg.type === "ok" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#498F00]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  )}
                  <span className="psn-wrap-anywhere">{profileMsg.text}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-semibold text-[#5A6A7C]"
                >
                  Display Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-email"
                  className="block text-xs font-semibold text-[#5A6A7C]"
                >
                  Email Address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="inline-flex items-center gap-2 rounded-full bg-[#071607] px-4 py-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5 text-[#B7FF00]" />
                <span>{profileSaving ? "Saving..." : "Save Profile"}</span>
              </button>
            </form>
          </section>

          {/* Change Password */}
          <section className="psn-glass-panel min-w-0 rounded-[22px] p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3 border-b border-[#182331]/8 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EDF2F7] text-[#071607]">
                <Lock className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-[#182331]">
                  Password Security
                </h2>
                <p className="text-xs text-[#788695]">
                  Protected with Argon2id hashing (minimum 10 characters).
                </p>
              </div>
            </div>

            <form onSubmit={savePassword} className="mt-4 space-y-4">
              {passwordMsg && (
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                    passwordMsg.type === "ok"
                      ? "border-[#C1E483] bg-[#E8F6CE] text-[#1B3A06]"
                      : "border-[#F3BFBF] bg-[#FDEAEA] text-[#991B1B]",
                  )}
                >
                  {passwordMsg.type === "ok" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#498F00]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  )}
                  <span className="psn-wrap-anywhere">{passwordMsg.text}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="current-password"
                  className="block text-xs font-semibold text-[#5A6A7C]"
                >
                  Current Password
                </label>
                <input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-semibold text-[#5A6A7C]"
                  >
                    New Password
                  </label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                  />
                </div>

                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-semibold text-[#5A6A7C]"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={10}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={passwordSaving}
                className="inline-flex items-center gap-2 rounded-full border border-[#182331]/12 bg-white px-4 py-2 text-xs font-semibold text-[#182331] transition-colors hover:bg-[#F4F7FB] disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5 text-[#5A6A7C]" />
                <span>
                  {passwordSaving ? "Updating..." : "Update Password"}
                </span>
              </button>
            </form>
          </section>
        </div>

        {/* Right Column: Media Config + Storage & FFmpeg Diagnostics */}
        <div className="min-w-0 space-y-5 xl:col-span-6">
          {/* Upload Limits & Video Clip Duration */}
          <section className="psn-glass-panel min-w-0 rounded-[22px] p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3 border-b border-[#182331]/8 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#071607] text-[#B7FF00]">
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-[#182331]">
                  Upload & Video Processing
                </h2>
                <p className="text-xs text-[#788695]">
                  Configure streaming file caps and FFmpeg web-clip duration.
                </p>
              </div>
            </div>

            <form onSubmit={saveMediaConfig} className="mt-4 space-y-4">
              {mediaMsg && (
                <div
                  className={cn(
                    "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
                    mediaMsg.type === "ok"
                      ? "border-[#C1E483] bg-[#E8F6CE] text-[#1B3A06]"
                      : "border-[#F3BFBF] bg-[#FDEAEA] text-[#991B1B]",
                  )}
                >
                  {mediaMsg.type === "ok" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#498F00]" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                  )}
                  <span className="psn-wrap-anywhere">{mediaMsg.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="max-upload-mb"
                    className="block text-xs font-semibold text-[#5A6A7C]"
                  >
                    Max Upload Size (MB)
                  </label>
                  <input
                    id="max-upload-mb"
                    type="number"
                    min={10}
                    max={2048}
                    required
                    value={maxUploadMb}
                    onChange={(e) => setMaxUploadMb(e.target.value)}
                    className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm tabular-nums"
                  />
                  <p className="text-[11px] text-[#788695]">
                    Default: 500 MB (streamed directly to disk).
                  </p>
                </div>

                <div className="min-w-0 space-y-1.5">
                  <label
                    htmlFor="max-clip-seconds"
                    className="block text-xs font-semibold text-[#5A6A7C]"
                  >
                    Max Video Clip Length (sec)
                  </label>
                  <input
                    id="max-clip-seconds"
                    type="number"
                    min={3}
                    max={60}
                    required
                    value={maxVideoClipSeconds}
                    onChange={(e) => setMaxVideoClipSeconds(e.target.value)}
                    className="psn-glass-input h-10 w-full rounded-xl px-3.5 text-sm tabular-nums"
                  />
                  <p className="text-[11px] text-[#788695]">
                    Default: 10s (shorter clips keep full duration).
                  </p>
                </div>
              </div>

              <div className="psn-glass-subtle space-y-2 rounded-xl p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#5A6A7C]">
                    Accepted Images
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {initial.mediaConfig.acceptedImageExtensions.map((ext) => (
                      <span
                        key={ext}
                        className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#182331] uppercase"
                      >
                        {ext}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#5A6A7C]">
                    Accepted Videos
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {initial.mediaConfig.acceptedVideoExtensions.map((ext) => (
                      <span
                        key={ext}
                        className="rounded-full bg-[#071607] px-2 py-0.5 text-[10px] font-semibold text-[#B7FF00] uppercase"
                      >
                        {ext}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={mediaSaving}
                className="inline-flex items-center gap-2 rounded-full bg-[#071607] px-4 py-2 text-xs font-semibold text-[#F4F5F0] transition-colors hover:bg-[#142D0B] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5 text-[#B7FF00]" />
                <span>
                  {mediaSaving ? "Saving..." : "Save Media Configuration"}
                </span>
              </button>
            </form>
          </section>

          {/* Storage & FFmpeg / FFprobe Diagnostics */}
          <section className="psn-glass-panel min-w-0 space-y-3.5 rounded-[22px] p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3 border-b border-[#182331]/8 pb-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EDF2F7] text-[#071607]">
                <HardDrive className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-[#182331]">
                  Storage & Runtime Diagnostics
                </h2>
                <p className="text-xs text-[#788695]">
                  Local disk directories, MariaDB engine, and FFmpeg binaries.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="psn-glass-subtle min-w-0 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#35495E]">
                    Persistent Media Root
                  </span>
                  <span className="shrink-0 rounded-full bg-[#E8F6CE] px-2.5 py-0.5 text-[10px] font-semibold text-[#1B3A06]">
                    Local Disk
                  </span>
                </div>
                <p className="psn-wrap-anywhere mt-1.5 font-mono text-xs font-semibold text-[#182331]">
                  {initial.storage.root}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {initial.storage.subdirectories.map((dir) => (
                    <code
                      key={dir}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-[#46566A]"
                    >
                      /{dir}
                    </code>
                  ))}
                </div>
              </div>

              <div className="psn-glass-subtle min-w-0 space-y-2 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#35495E]">
                    <Cpu className="h-3.5 w-3.5 text-[#071607]" />
                    <span>FFmpeg & FFprobe Pipeline</span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                      initial.ffmpeg.ready
                        ? "bg-[#E8F6CE] text-[#1B3A06]"
                        : "bg-[#FDEAEA] text-[#991B1B]",
                    )}
                  >
                    {initial.ffmpeg.ready ? "Ready" : "Unavailable"}
                  </span>
                </div>
                <div className="space-y-1 text-[11px]">
                  <p className="psn-wrap-anywhere text-[#647486]">
                    FFmpeg ({initial.ffmpeg.ffmpeg.source}):{" "}
                    <span className="font-mono text-[#182331]">
                      {initial.ffmpeg.ffmpeg.available
                        ? (initial.ffmpeg.ffmpeg.version ?? "Available")
                        : "Not found"}
                    </span>
                  </p>
                  <p className="psn-wrap-anywhere text-[#647486]">
                    FFprobe ({initial.ffmpeg.ffprobe.source}):{" "}
                    <span className="font-mono text-[#182331]">
                      {initial.ffmpeg.ffprobe.available
                        ? (initial.ffmpeg.ffprobe.version ?? "Available")
                        : "Not found"}
                    </span>
                  </p>
                </div>
              </div>

              <div className="psn-glass-subtle min-w-0 rounded-xl p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#35495E]">
                    <Database className="h-3.5 w-3.5 text-[#071607]" />
                    <span>MariaDB Connection</span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums",
                      initial.database.ok
                        ? "bg-[#E8F6CE] text-[#1B3A06]"
                        : "bg-[#FDEAEA] text-[#991B1B]",
                    )}
                  >
                    {initial.database.ok
                      ? `Healthy · ${initial.database.latencyMs}ms`
                      : "Error"}
                  </span>
                </div>
                <p className="psn-wrap-anywhere mt-1.5 text-[11px] text-[#647486]">
                  Database:{" "}
                  <span className="font-mono font-semibold text-[#182331]">
                    {initial.database.database ?? "psn_studio"}
                  </span>{" "}
                  · Engine:{" "}
                  <span className="font-mono font-semibold text-[#182331]">
                    {initial.database.version ?? "MariaDB"}
                  </span>
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

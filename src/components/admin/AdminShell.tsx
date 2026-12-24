"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Cpu,
  Database,
  ExternalLink,
  FolderKanban,
  HardDrive,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  Settings,
  UploadCloud,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";

export interface AdminNavUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface AdminSystemStatus {
  dbOk: boolean;
  dbLatencyMs: number;
  storageOk: boolean;
  ffmpegReady: boolean;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/media", label: "Media Library", icon: Images, exact: false },
  {
    href: "/admin/sections",
    label: "Section Manager",
    icon: FolderKanban,
    exact: false,
  },
  {
    href: "/admin/testimonials",
    label: "Testimonials",
    icon: MessageSquareQuote,
    exact: false,
  },
  {
    href: "/admin/uploads",
    label: "Uploads",
    icon: UploadCloud,
    exact: false,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: Settings,
    exact: false,
  },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getSectionHeading(pathname: string): string {
  if (pathname === "/admin") return "Overview";
  if (pathname.startsWith("/admin/media")) return "Media Library";
  if (pathname.startsWith("/admin/sections")) return "Section Manager";
  if (pathname.startsWith("/admin/testimonials")) return "Testimonials";
  if (pathname.startsWith("/admin/uploads")) return "Uploads";
  if (pathname.startsWith("/admin/settings")) return "Settings";
  return "Admin";
}

export function AdminShell({
  user,
  status,
  children,
}: {
  user: AdminNavUser;
  status: AdminSystemStatus;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMobileDrawerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  function isActive(href: string, exact: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <div className="psn-admin-canvas min-h-screen overflow-x-clip selection:bg-[#B7FF00] selection:text-[#071607]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px] gap-4 px-3 py-3 sm:px-5 sm:py-4 lg:gap-6 lg:px-6 lg:py-5">
        {/* LEFT VERTICAL ICON RAIL (md+) — explicit z-40 so tooltips always float above cards */}
        <aside
          aria-label="Primary admin navigation"
          className="relative z-40 hidden shrink-0 md:flex md:flex-col"
        >
          <div className="psn-glass-rail sticky top-5 flex h-[calc(100vh-2.5rem)] max-h-[760px] w-[66px] flex-col items-center justify-between rounded-[22px] py-3.5">
            <Link
              href="/admin"
              title="PSN Studio CMS"
              className="group relative flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#071607] transition-opacity hover:opacity-92 focus-visible:outline-2 focus-visible:outline-[#071607]"
            >
              <span className="font-display text-[11px] font-bold tracking-tight text-[#F4F5F0]">
                P<span className="text-[#B7FF00]">S</span>N
              </span>
              <span className="pointer-events-none absolute left-[calc(100%+12px)] z-50 whitespace-nowrap rounded-lg bg-[#182331] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                PSN Studio CMS
              </span>
            </Link>

            <nav
              aria-label="Admin sections"
              className="flex flex-col items-center gap-2"
            >
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.href, item.exact);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-11 w-11 items-center justify-center rounded-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-[#071607]",
                      active
                        ? "bg-[#071607] text-[#B7FF00]"
                        : "text-[#647488] hover:bg-white/90 hover:text-[#182331]",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.85} />
                    <span className="pointer-events-none absolute left-[calc(100%+12px)] z-50 whitespace-nowrap rounded-lg bg-[#182331] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex flex-col items-center gap-1.5">
              <Link
                href="/"
                target="_blank"
                rel="noreferrer"
                aria-label="Open public website"
                className="group relative flex h-10 w-10 items-center justify-center rounded-[12px] text-[#647488] transition-colors hover:bg-white/90 hover:text-[#182331]"
              >
                <ExternalLink className="h-4 w-4" />
                <span className="pointer-events-none absolute left-[calc(100%+12px)] z-50 whitespace-nowrap rounded-lg bg-[#182331] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  Public Website
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Sign out"
                className="group relative flex h-10 w-10 items-center justify-center rounded-[12px] text-[#788695] transition-colors hover:bg-[#FDEAEA] hover:text-[#B91C1C] disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                <span className="pointer-events-none absolute left-[calc(100%+12px)] z-50 whitespace-nowrap rounded-lg bg-[#182331] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  {loggingOut ? "Signing out..." : "Sign Out"}
                </span>
              </button>
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT COLUMN */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* TOP STATUS BAR — explicit z-30 so profile popover floats cleanly above page cards */}
          <header className="psn-glass-panel sticky top-3 z-30 flex items-center justify-between gap-3 rounded-[18px] px-3 py-2 sm:px-4 lg:top-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation drawer"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4DDE8] bg-white/90 text-[#182331] hover:bg-white md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <Link
                href="/admin"
                className="inline-flex shrink-0 items-center rounded-xl bg-[#071607] px-2.5 py-1.5"
              >
                <Logo size="sm" decorative className="h-[17px] sm:h-[18px]" />
              </Link>

              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-[#CBD5E1] sm:block"
              />
              <span className="hidden truncate text-xs font-medium text-[#5B6B7E] sm:inline">
                {getSectionHeading(pathname)}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {/* Live Backend Status Indicators */}
              <div
                aria-label="System health indicators"
                className="hidden items-center gap-1.5 xl:flex"
              >
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5DEE8] bg-white/75 px-2.5 py-1 text-[11px] font-medium text-[#334357]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      status.dbOk ? "bg-[#5AA800]" : "bg-[#EF4444]",
                    )}
                  />
                  <Database className="h-3 w-3 text-[#788695]" />
                  <span>
                    {status.dbOk
                      ? `MariaDB ${status.dbLatencyMs}ms`
                      : "DB Offline"}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5DEE8] bg-white/75 px-2.5 py-1 text-[11px] font-medium text-[#334357]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      status.storageOk ? "bg-[#5AA800]" : "bg-[#EF4444]",
                    )}
                  />
                  <HardDrive className="h-3 w-3 text-[#788695]" />
                  <span>{status.storageOk ? "Storage OK" : "Storage Err"}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D5DEE8] bg-white/75 px-2.5 py-1 text-[11px] font-medium text-[#334357]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      status.ffmpegReady ? "bg-[#5AA800]" : "bg-[#F59E0B]",
                    )}
                  />
                  <Cpu className="h-3 w-3 text-[#788695]" />
                  <span>
                    {status.ffmpegReady ? "FFmpeg OK" : "FFmpeg Off"}
                  </span>
                </span>
              </div>

              <Link
                href="/admin/settings"
                title="System status details"
                className="hidden items-center gap-1.5 rounded-full border border-[#D5DEE8] bg-white/75 px-2.5 py-1 text-[11px] font-medium text-[#334357] sm:inline-flex xl:hidden"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    status.dbOk && status.storageOk && status.ffmpegReady
                      ? "bg-[#5AA800]"
                      : "bg-[#F59E0B]",
                  )}
                />
                <span>
                  {status.dbOk && status.storageOk && status.ffmpegReady
                    ? "Systems OK"
                    : "Check Status"}
                </span>
              </Link>

              {/* Profile Menu */}
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 rounded-full border border-[#D5DEE8] bg-white/85 py-1 pr-2.5 pl-1 transition-colors hover:bg-white"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#071607] text-[10px] font-semibold text-[#B7FF00]">
                    {getInitials(user.name)}
                  </span>
                  <span className="hidden max-w-[110px] truncate text-left text-xs font-medium text-[#182331] sm:block">
                    {user.name}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-[#788695] transition-transform",
                      profileOpen && "rotate-180",
                    )}
                  />
                </button>

                {profileOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#D4DDE8] bg-white p-1.5 shadow-[0_18px_42px_-16px_rgba(24,35,49,0.24)]"
                  >
                    <div className="border-b border-[#E5ECF3] px-3 py-2">
                      <p className="truncate text-sm font-semibold text-[#182331]">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-[#788695]">
                        {user.email}
                      </p>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/admin/settings"
                        onClick={() => setProfileOpen(false)}
                        role="menuitem"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#334357] hover:bg-[#F1F5F9] hover:text-[#182331]"
                      >
                        <Settings className="h-3.5 w-3.5 text-[#788695]" />
                        <span>Settings</span>
                      </Link>
                      <Link
                        href="/"
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setProfileOpen(false)}
                        role="menuitem"
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#334357] hover:bg-[#F1F5F9] hover:text-[#182331]"
                      >
                        <ExternalLink className="h-3.5 w-3.5 text-[#788695]" />
                        <span>View Public Website</span>
                      </Link>
                    </div>

                    <div className="mt-1 border-t border-[#E5ECF3] pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FDEAEA] disabled:opacity-60"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="mt-5 min-w-0 flex-1 pb-10 sm:mt-6">{children}</main>
        </div>
      </div>

      {/* MOBILE DRAWER (< md) */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile admin navigation"
          className="fixed inset-0 z-50 flex md:hidden"
        >
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-[#182331]/30 backdrop-blur-xs"
          />
          <div className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col justify-between border-r border-[#D4DDE8] bg-[#F4F7FA] p-4 shadow-2xl">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/admin"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="inline-flex items-center rounded-xl bg-[#071607] px-2.5 py-1.5"
                >
                  <Logo size="sm" decorative className="h-[18px]" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close navigation drawer"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4DDE8] bg-white text-[#182331]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav
                aria-label="Mobile admin sections"
                className="mt-6 flex flex-col gap-1"
              >
                {NAV_ITEMS.map((item) => {
                  const active = isActive(item.href, item.exact);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileDrawerOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-[#071607] text-[#F4F5F0]"
                          : "text-[#46566A] hover:bg-white hover:text-[#182331]",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-[#B7FF00]" : "text-[#788695]",
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-5 space-y-2 rounded-xl border border-[#DCE4EE] bg-white/80 p-3 text-xs">
                <p className="text-[10px] font-semibold tracking-wider text-[#788695] uppercase">
                  System Health
                </p>
                <div className="flex items-center justify-between text-[#182331]">
                  <span className="inline-flex items-center gap-1.5">
                    <Database className="h-3.5 w-3.5 text-[#788695]" />
                    MariaDB
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      status.dbOk ? "text-[#2F6B00]" : "text-[#B91C1C]",
                    )}
                  >
                    {status.dbOk ? `${status.dbLatencyMs}ms` : "Offline"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#182331]">
                  <span className="inline-flex items-center gap-1.5">
                    <HardDrive className="h-3.5 w-3.5 text-[#788695]" />
                    Storage
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      status.storageOk ? "text-[#2F6B00]" : "text-[#B91C1C]",
                    )}
                  >
                    {status.storageOk ? "Ready" : "Error"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#182331]">
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-[#788695]" />
                    FFmpeg
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      status.ffmpegReady ? "text-[#2F6B00]" : "text-[#B45309]",
                    )}
                  >
                    {status.ffmpegReady ? "Ready" : "Unavailable"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-[#D7E0EA] pt-3">
              <Link
                href="/"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium text-[#182331]"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#788695]" />
                <span>View Public Website</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center gap-2.5 rounded-xl bg-[#FDEAEA] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { ArrowUpRight } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

const NAV_LINKS = [
  { label: "Home", href: "#" },
  { label: "Services", href: "#services" },
  { label: "Work", href: "#work" },
  { label: "About", href: "#about" },
  { label: "Blog", href: "#blog" },
] as const;

const ACTIVE_INDEX = 0;

/**
 * Floating, container-less navigation. Links sit directly over the animated
 * chromatic light-wave background; only the "Get in Touch" CTA has its own
 * glass surface and translucent border.
 */
export function Navbar({ logoSrc }: { logoSrc?: string | null } = {}) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const [indicator, setIndicator] = useState<{ x: number; ready: boolean }>({
    x: 0,
    ready: false,
  });
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const target = hovered ?? ACTIVE_INDEX;

  // Slide the lime indicator dot under the hovered (or active) link.
  // Deferred to rAF & skipped on mobile (< 768px) to avoid mount-time forced reflows.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      if (window.innerWidth < 768) return;
      const link = linkRefs.current[target];
      const list = listRef.current;
      if (!link || !list) return;
      const l = link.getBoundingClientRect();
      const p = list.getBoundingClientRect();
      if (l.width === 0 || p.width === 0) return;
      setIndicator({ x: l.left - p.left + l.width / 2, ready: true });
    };
    const schedule = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("resize", schedule, { passive: true });
    void document.fonts?.ready.then(schedule);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
    };
  }, [target]);

  // Mobile menu: lock scroll, close on Escape, close when resizing up.
  useEffect(() => {
    if (!open) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const mq = window.matchMedia("(min-width: 768px)");
    const onMq = () => mq.matches && setOpen(false);

    window.addEventListener("keydown", onKey);
    mq.addEventListener("change", onMq);
    return () => {
      document.documentElement.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      mq.removeEventListener("change", onMq);
    };
  }, [open]);

  return (
    <header className="absolute inset-x-0 top-0 z-50">
      <nav
        aria-label="Primary"
        className="relative mx-auto flex h-20 max-w-[1320px] items-center justify-between px-5 sm:px-8 md:h-24 lg:px-12"
      >
        {/* Left — logo */}
        <a
          href="#"
          data-nav-reveal
          style={{ "--nav-i": 0 } as CSSProperties}
          className="relative z-[60] rounded-md outline-none focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent"
          aria-label="PSN Studio — Home"
        >
          <Logo size="sm" decorative src={logoSrc} />
        </a>

        {/* Center — links (desktop) */}
        <ul
          ref={listRef}
          onMouseLeave={() => setHovered(null)}
          className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1 md:flex"
        >
          {NAV_LINKS.map((link, i) => (
            <li
              key={link.label}
              data-nav-reveal
              style={{ "--nav-i": i + 1 } as CSSProperties}
            >
              <a
                ref={(el) => {
                  linkRefs.current[i] = el;
                }}
                href={link.href}
                aria-current={i === ACTIVE_INDEX ? "page" : undefined}
                onMouseEnter={() => setHovered(i)}
                onFocus={() => setHovered(i)}
                onBlur={() => setHovered(null)}
                className={cn(
                  "relative block rounded-full px-4 py-2 text-[0.9rem] font-medium tracking-[-0.005em] outline-none transition-colors duration-300 [text-shadow:0_1px_14px_rgb(0_0_0/0.6)] focus-visible:text-cream md:px-3 lg:px-5",
                  i === target ? "text-cream" : "text-cream/70 hover:text-cream",
                )}
              >
                {link.label}
              </a>
            </li>
          ))}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute -bottom-1 left-0 size-1 rounded-full bg-lime shadow-[0_0_10px_2px_rgb(183_255_0/0.6)] transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              indicator.ready ? "opacity-100" : "opacity-0",
            )}
            style={{ transform: `translateX(${indicator.x - 2}px)` }}
          />
        </ul>

        {/* Right — CTA + mobile toggle */}
        <div className="relative z-[60] flex items-center gap-3">
          <a
            href="#contact"
            data-nav-reveal
            style={{ "--nav-i": 6 } as CSSProperties}
            className="glass-pill group relative hidden h-11 items-center gap-2.5 overflow-hidden rounded-full border border-[#D5FF69]/25 pl-5 pr-1.5 text-[0.875rem] font-medium text-[#F7F9F4] outline-none transition-[border-color,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#D5FF69]/50 hover:bg-[#142D0B]/40 focus-visible:border-lime/75 sm:inline-flex"
          >
            Get in Touch
            <span className="relative grid size-8 place-items-center rounded-full bg-lime text-ink">
              <ArrowUpRight className="size-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </a>

          <button
            ref={menuButtonRef}
            type="button"
            data-nav-reveal
            style={{ "--nav-i": 6 } as CSSProperties}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
            className="relative grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-lime/70 md:hidden"
          >
            <span className="relative block h-3 w-6">
              <span
                className={cn(
                  "absolute left-0 top-0 h-[1.5px] w-6 rounded-full bg-cream transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  open && "translate-y-[5.25px] rotate-45",
                )}
              />
              <span
                className={cn(
                  "absolute bottom-0 right-0 h-[1.5px] rounded-full bg-cream transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  open ? "w-6 -translate-y-[5.25px] -rotate-45" : "w-4",
                )}
              />
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div
        id="mobile-menu"
        inert={!open}
        className={cn(
          "fixed inset-0 z-50 flex flex-col bg-forest-950/75 px-6 pb-10 pt-28 backdrop-blur-2xl transition-[opacity,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden",
          open ? "visible opacity-100" : "invisible opacity-0",
        )}
      >
        <ul className="flex flex-col gap-1">
          {NAV_LINKS.map((link, i) => (
            <li
              key={link.label}
              className={cn(
                "transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
              )}
              style={{ transitionDelay: open ? `${80 + i * 60}ms` : "0ms" }}
            >
              <a
                href={link.href}
                onClick={() => setOpen(false)}
                aria-current={i === ACTIVE_INDEX ? "page" : undefined}
                className="group flex items-center justify-between border-b border-white/[0.07] py-4 font-display text-[2.1rem] font-semibold tracking-[-0.035em] text-cream/85 outline-none transition-colors hover:text-cream focus-visible:text-lime"
              >
                <span className="flex items-center gap-3">
                  {link.label}
                  {i === ACTIVE_INDEX && (
                    <span className="size-1.5 rounded-full bg-lime shadow-[0_0_10px_2px_rgb(183_255_0/0.55)]" />
                  )}
                </span>
                <ArrowUpRight className="size-5 text-cream/30 transition-all duration-300 group-hover:text-lime" />
              </a>
            </li>
          ))}
        </ul>

        <div
          className={cn(
            "mt-auto transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
            open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0",
          )}
          style={{ transitionDelay: open ? "420ms" : "0ms" }}
        >
          <a
            href="#contact"
            onClick={() => setOpen(false)}
            className="glass-pill flex h-14 items-center justify-between rounded-full border border-white/15 pl-6 pr-2 text-base font-medium text-cream"
          >
            Get in Touch
            <span className="grid size-10 place-items-center rounded-full bg-lime text-ink">
              <ArrowUpRight className="size-4" />
            </span>
          </a>
        </div>
      </div>
    </header>
  );
}

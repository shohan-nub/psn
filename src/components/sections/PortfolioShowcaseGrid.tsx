"use client";

import * as React from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  getItemsByCategory,
  getPortfolioColumns,
  portfolioCategories,
  portfolioItems,
  type PortfolioCategory,
  type PortfolioItem,
} from "@/data/portfolio";
import { PortfolioShowcaseCard } from "@/components/portfolio/PortfolioShowcaseCard";
import { ArrowUpRight } from "@/components/ui/icons";
import { PixelPhoneFrame } from "@/components/ui/PixelPhoneFrame";
import {
  PSN_DURATION,
  PSN_EASE,
  useHydratedReducedMotion,
} from "@/lib/motion";

type BreakpointMode = "desktop" | "tablet" | "mobile";

function getBreakpointMode(): BreakpointMode {
  if (typeof window === "undefined") return "desktop";
  if (window.innerWidth >= 1024) return "desktop";
  if (window.innerWidth >= 768) return "tablet";
  return "mobile";
}

interface PinTriggerHandle {
  start: number;
  end: number;
}

export interface PortfolioShowcaseGridProps {
  items?: readonly PortfolioItem[];
  categories?: readonly PortfolioCategory[];
}

/**
 * Spacious pinned deep forest-green matte Portfolio Showcase panel resting on
 * the clean `#F4F5F0` off-white page canvas.
 *
 * Desktop & Tablet: GSAP ScrollTrigger pins the single matte `#071607` panel
 * with generous outer and interior breathing space while the editorial light
 * iPhone interface stays stationary on the left and the natural-color gallery
 * columns glide smoothly at independent vertical speeds on the right.
 *
 * Mobile: Natural unpinned vertical composition inside the `#071607` panel
 * with zero GSAP/ScrollTrigger overhead.
 */
export function PortfolioShowcaseGrid({
  items = portfolioItems,
  categories = portfolioCategories,
}: PortfolioShowcaseGridProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const pinStageRef = React.useRef<HTMLDivElement>(null);
  const galleryViewportRef = React.useRef<HTMLDivElement>(null);
  const pinTriggerRef = React.useRef<PinTriggerHandle | null>(null);
  const activeIdxRef = React.useRef(0);

  const [mode, setMode] = React.useState<BreakpointMode>(getBreakpointMode);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const still = useHydratedReducedMotion();

  React.useEffect(() => {
    const mqDesktop = window.matchMedia("(min-width: 1024px)");
    const mqTablet = window.matchMedia("(min-width: 768px)");
    const sync = () => {
      setMode(
        mqDesktop.matches ? "desktop" : mqTablet.matches ? "tablet" : "mobile",
      );
    };
    sync();
    mqDesktop.addEventListener("change", sync);
    mqTablet.addEventListener("change", sync);
    return () => {
      mqDesktop.removeEventListener("change", sync);
      mqTablet.removeEventListener("change", sync);
    };
  }, []);

  const desktopColumns = React.useMemo(
    () => (mode === "desktop" ? getPortfolioColumns(items, 3) : []),
    [items, mode],
  );
  const tabletColumns = React.useMemo(
    () => (mode === "tablet" ? getPortfolioColumns(items, 2) : []),
    [items, mode],
  );

  const safeIndex = Math.min(activeIndex, Math.max(0, categories.length - 1));
  const activeCategory = categories[safeIndex] ?? categories[0]!;

  const activeCategoryItems = React.useMemo(
    () => getItemsByCategory(activeCategory.id, items),
    [activeCategory.id, items],
  );

  const syncActiveIndex = React.useCallback((next: number) => {
    if (activeIdxRef.current === next) return;
    activeIdxRef.current = next;
    setActiveIndex(next);
  }, []);

  // Load GSAP + ScrollTrigger strictly for desktop/tablet pinned inner-column
  // scroll choreography. Mobile (< 768px) uses zero ScrollTrigger listeners.
  React.useEffect(() => {
    if (mode === "mobile" || still) {
      pinTriggerRef.current = null;
      return;
    }

    let cancelled = false;
    let ctx: { revert: () => void } | null = null;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ default: gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);

        ctx = gsap.context(() => {
          const stage = pinStageRef.current;
          const viewport = galleryViewportRef.current;
          if (!stage || !viewport) return;

          const colAttr =
            mode === "desktop" ? "[data-work-col]" : "[data-tablet-col]";
          const cols = Array.from(
            viewport.querySelectorAll<HTMLElement>(colAttr),
          );
          if (cols.length === 0) return;

          const catCount = Math.max(1, categories.length);
          const startOffsets = mode === "desktop" ? [16, 70, 4] : [14, 60];
          const extraEndOffsets = mode === "desktop" ? [0, 36, -14] : [0, 24];

          const getViewportH = () => Math.max(440, viewport.clientHeight);
          const getColTravel = (el: HTMLElement, idx: number) => {
            const baseTravel = Math.max(
              0,
              el.scrollHeight - getViewportH() + 44,
            );
            return Math.max(0, baseTravel + (extraEndOffsets[idx] ?? 0));
          };
          const getPinDistance = () => {
            const maxTravel = cols.reduce(
              (max, el, idx) => Math.max(max, getColTravel(el, idx)),
              0,
            );
            return Math.max(
              Math.round(getViewportH() * 1.45),
              Math.round(maxTravel * 1.15),
            );
          };

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: stage,
              start: "top top",
              end: () => `+=${getPinDistance()}`,
              pin: true,
              pinSpacing: true,
              scrub: 0.42,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onRefresh: (self) => {
                pinTriggerRef.current = self;
              },
              onUpdate: (self) => {
                pinTriggerRef.current = self;
                const next = Math.min(
                  catCount - 1,
                  Math.floor(self.progress * catCount),
                );
                syncActiveIndex(next);
              },
            },
          });

          cols.forEach((col, idx) => {
            const startY = startOffsets[idx] ?? 32;
            tl.fromTo(
              col,
              { y: startY, force3D: true },
              {
                y: () => -getColTravel(col, idx),
                ease: "none",
                force3D: true,
              },
              0,
            );
          });

          if (tl.scrollTrigger) {
            pinTriggerRef.current = tl.scrollTrigger;
          }
        }, rootRef);
      },
    );

    return () => {
      cancelled = true;
      pinTriggerRef.current = null;
      ctx?.revert();
    };
  }, [mode, still, categories.length, items.length, syncActiveIndex]);

  const handleSelectCategory = React.useCallback(
    (index: number) => {
      syncActiveIndex(index);

      if (mode === "mobile") return;

      const trigger = pinTriggerRef.current;
      if (trigger && trigger.end > trigger.start) {
        const span = trigger.end - trigger.start;
        const targetProgress =
          index === 0
            ? 0.02
            : Math.min(0.95, (index + 0.35) / Math.max(1, categories.length));
        const scrollTarget = Math.max(
          0,
          Math.round(trigger.start + span * targetProgress),
        );
        window.scrollTo({
          top: scrollTarget,
          behavior: still ? "auto" : "smooth",
        });
        return;
      }

      const stage = pinStageRef.current;
      if (!stage) return;
      const top = Math.round(stage.getBoundingClientRect().top + window.scrollY);
      window.scrollTo({
        top: Math.max(0, top),
        behavior: still ? "auto" : "smooth",
      });
    },
    [categories.length, mode, still, syncActiveIndex],
  );

  const nextCategoryIndex = (safeIndex + 1) % categories.length;
  const nextMobileCategory = categories[nextCategoryIndex]!;

  /**
   * Minimal, spacious editorial portfolio interface inside `PixelPhoneFrame`.
   * Displays only the active category's editorial heading and single concise
   * supporting sentence on a subtle frosted matte-glass surface over `#F4F5F0`,
   * paired with restrained category selectors synchronized with the gallery.
   */
  const renderPhoneScreen = () => (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-[#F4F5F0] px-4 pb-6 pt-12 text-[#071607] @min-[280px]:px-5 @min-[280px]:pb-7 @min-[280px]:pt-14 @min-[320px]:px-6">
      {/* Subtle studio tonal field behind the frosted matte-glass surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 92% 58% at 86% 24%, rgba(20, 45, 11, 0.085) 0%, rgba(20, 45, 11, 0.025) 48%, transparent 74%), radial-gradient(ellipse 84% 56% at 14% 64%, rgba(183, 255, 0, 0.115) 0%, rgba(213, 255, 105, 0.035) 46%, transparent 72%)",
        }}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 300 620"
        fill="none"
        className="pointer-events-none absolute inset-0 size-full"
      >
        <path
          d="M -28 228 C 62 172, 178 190, 328 134"
          stroke="#142D0B"
          strokeOpacity="0.09"
          strokeWidth="1"
        />
        <path
          d="M -20 436 C 92 396, 210 422, 328 356"
          stroke="#142D0B"
          strokeOpacity="0.075"
          strokeWidth="1"
        />
        <circle
          cx="250"
          cy="176"
          r="86"
          stroke="#24500B"
          strokeOpacity="0.065"
          strokeWidth="1"
        />
      </svg>

      {/* Center: Ultra-clean Frosted Matte-Glass Editorial Surface */}
      <div className="relative z-10 my-auto py-4">
        <div
          data-phone-matte-glass
          className="relative overflow-hidden rounded-[24px] border border-[#071607]/[0.085] bg-[#FFFFFF]/[0.66] px-5 py-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_18px_36px_-26px_rgba(7,22,7,0.16)] backdrop-blur-[10px] @min-[280px]:rounded-[28px] @min-[280px]:px-6 @min-[280px]:py-8 @min-[320px]:px-7 @min-[320px]:py-9"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeCategory.id}
              data-active-category={activeCategory.id}
              initial={still ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={still ? undefined : { opacity: 0, y: -4 }}
              transition={{
                duration: still ? 0 : PSN_DURATION.fast,
                ease: PSN_EASE,
              }}
            >
              {/* Prominent editorial heading */}
              <h3 className="font-display text-[1.72rem] font-semibold leading-[1.02] tracking-[-0.036em] text-[#071607] @min-[280px]:text-[2.05rem] @min-[320px]:text-[2.32rem]">
                <span className="block">{activeCategory.titleLead}</span>
                <span className="mt-0.5 block font-serif text-[1.82rem] font-medium italic leading-[1.06] tracking-[-0.015em] text-[#142D0B] @min-[280px]:text-[2.18rem] @min-[320px]:text-[2.46rem]">
                  {activeCategory.titleAccent}
                </span>
              </h3>

              {/* Subtle horizontal divider */}
              <div
                aria-hidden="true"
                className="my-4 h-px w-full bg-[#071607]/[0.12] @min-[280px]:my-5"
              />

              {/* Single concise supporting sentence */}
              <p className="min-h-[42px] font-sans text-[0.82rem] leading-[1.52] text-[#071607]/68 @min-[280px]:min-h-[48px] @min-[280px]:text-[0.92rem] @min-[320px]:min-h-[52px] @min-[320px]:text-[0.98rem]">
                {activeCategory.description}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom: Minimal category switcher synchronized with the gallery */}
      <nav
        aria-label="Filter work by category"
        className="relative z-10 border-t border-[#071607]/[0.08] pt-3 @min-[280px]:pt-3.5"
      >
        <ul className="flex flex-col gap-1">
          {categories.map((cat, idx) => {
            const isActive = idx === safeIndex;
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => handleSelectCategory(idx)}
                  aria-current={isActive ? "true" : undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 py-[6px] text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#071607]/30 @min-[280px]:px-4 @min-[280px]:py-[8px] ${
                    isActive
                      ? "bg-[#FFFFFF]/86 text-[#071607] shadow-[0_1px_2px_rgba(7,22,7,0.06)] ring-1 ring-[#071607]/[0.09]"
                      : "text-[#071607]/52 hover:bg-[#071607]/[0.035] hover:text-[#071607]"
                  }`}
                >
                  <span
                    className={`truncate font-display text-[0.76rem] tracking-[-0.015em] @min-[280px]:text-[0.84rem] @min-[320px]:text-[0.88rem] ${
                      isActive ? "font-medium" : "font-normal"
                    }`}
                  >
                    {cat.label}
                  </span>

                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full transition-colors duration-200 ${
                      isActive
                        ? "bg-[#B7FF00] ring-1 ring-[#071607]/25"
                        : "bg-[#071607]/15"
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );

  const renderPanelHeader = (compact = false) => (
    <header
      data-work-header
      className={`shrink-0 text-center ${
        compact
          ? "px-2 pb-6 pt-1 sm:pb-7"
          : "px-4 pb-2.5 pt-4 lg:pb-3 lg:pt-5"
      }`}
    >
      <h2
        id="selected-work-heading"
        className={`font-display font-semibold leading-[1.03] tracking-[-0.038em] text-[#F7F9F4] ${
          compact
            ? "text-[2.15rem] sm:text-[2.45rem]"
            : "text-[2.05rem] lg:text-[2.35rem] xl:text-[2.6rem]"
        }`}
      >
        Selected Work
      </h2>
      <p
        className={`mx-auto max-w-[42ch] font-sans leading-[1.48] text-[#EDF2DC]/66 ${
          compact
            ? "mt-2 text-[0.86rem] sm:text-[0.92rem]"
            : "mt-1.5 text-[0.86rem] lg:text-[0.9rem] xl:text-[0.94rem]"
        }`}
      >
        Where creative vision meets cinematic storytelling.
      </p>
    </header>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef}>
        {mode === "desktop" && (
          <div
            ref={pinStageRef}
            data-work-pin-stage="desktop"
            className={`mx-auto flex w-full max-w-[1460px] items-center justify-center px-6 lg:px-10 xl:px-14 ${
              still
                ? "py-6"
                : "h-screen py-4 supports-[height:100svh]:h-[100svh]"
            }`}
          >
            {/* ONE solid deep forest-green matte panel housing heading, subtitle, prominent iPhone & gallery */}
            <div
              data-work-panel
              className={`relative flex w-full flex-col overflow-hidden rounded-[38px] border border-[#142D0B]/85 bg-[#071607] px-8 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_32px_72px_-36px_rgba(3,9,3,0.42),0_12px_28px_-16px_rgba(3,9,3,0.2)] lg:rounded-[46px] lg:px-12 xl:px-14 ${
                still ? "pb-12" : "h-full max-h-[880px]"
              }`}
            >
              {renderPanelHeader(false)}

              <div
                className={`flex min-h-0 flex-1 lg:gap-12 xl:gap-16 ${
                  still ? "items-start" : "items-center"
                }`}
              >
                {/* LEFT SIDE — Prominent, unclipped Motion Brew PixelPhoneFrame (+32% visual area, exact 365:740 aspect ratio) */}
                <aside
                  data-work-sticky
                  aria-label="Portfolio categories"
                  className={`flex shrink-0 items-center justify-center lg:pl-2 xl:pl-3 ${
                    still
                      ? "sticky top-[8svh] self-start py-4"
                      : "h-full pb-4 pt-1 xl:pb-5 xl:pt-1"
                  }`}
                >
                  <PixelPhoneFrame
                    showHomeIndicator
                    chassisTone="dark-surface"
                    className={
                      still
                        ? "h-[740px] w-[365px] shrink-0"
                        : "[--phone-h:min(744px,calc(100svh-160px))] h-[var(--phone-h)] w-[calc(var(--phone-h)*365/740)] shrink-0"
                    }
                    screenClassName="bg-[#F4F5F0]"
                  >
                    {renderPhoneScreen()}
                  </PixelPhoneFrame>
                </aside>

                {/* RIGHT SIDE — Rebalanced 3-Column Natural-Color Portfolio Gallery in its own clear lane */}
                <div
                  ref={galleryViewportRef}
                  data-work-gallery="desktop"
                  className={`relative min-w-0 flex-1 ${
                    still ? "" : "h-full overflow-hidden"
                  }`}
                >
                  {!still && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-gradient-to-b from-[#071607] via-[#071607]/60 to-transparent"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-10 bg-gradient-to-t from-[#071607] via-[#071607]/55 to-transparent"
                      />
                    </>
                  )}
                  <div className="grid grid-cols-[1.06fr_1fr_0.94fr] items-start gap-5 xl:gap-6">
                    {desktopColumns.map((colItems, colIdx) => (
                      <div
                        key={colIdx}
                        data-work-col={colIdx}
                        className="flex flex-col gap-5 will-change-transform xl:gap-6"
                      >
                        {colItems.map((item) => (
                          <PortfolioShowcaseCard key={item.id} item={item} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {mode === "tablet" && (
          <div
            ref={pinStageRef}
            data-work-pin-stage="tablet"
            className={`mx-auto flex w-full max-w-[1024px] items-center justify-center px-6 ${
              still
                ? "py-5"
                : "h-screen py-5 supports-[height:100svh]:h-[100svh]"
            }`}
          >
            {/* ONE solid deep forest-green matte panel for tablet */}
            <div
              data-work-panel
              className={`relative flex w-full flex-col overflow-hidden rounded-[36px] border border-[#142D0B]/85 bg-[#071607] px-6 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_28px_64px_-32px_rgba(3,9,3,0.4)] ${
                still ? "pb-9" : "h-full max-h-[840px]"
              }`}
            >
              {renderPanelHeader(false)}

              <div
                className={`flex min-h-0 flex-1 gap-8 ${
                  still ? "items-start" : "items-center"
                }`}
              >
                {/* LEFT SIDE — Prominent Tablet iPhone Mockup with authentic 365:740 aspect ratio */}
                <aside
                  data-work-sticky
                  aria-label="Portfolio categories"
                  className={`flex shrink-0 items-center justify-center pl-1 ${
                    still
                      ? "sticky top-[10svh] self-start py-2"
                      : "h-full pb-4 pt-1"
                  }`}
                >
                  <PixelPhoneFrame
                    showHomeIndicator
                    chassisTone="dark-surface"
                    className={
                      still
                        ? "h-[656px] w-[324px] shrink-0"
                        : "[--phone-h:min(656px,calc(100svh-180px))] h-[var(--phone-h)] w-[calc(var(--phone-h)*365/740)] shrink-0"
                    }
                    screenClassName="bg-[#F4F5F0]"
                  >
                    {renderPhoneScreen()}
                  </PixelPhoneFrame>
                </aside>

                {/* RIGHT SIDE — Balanced 2-Column Asymmetric Media Gallery */}
                <div
                  ref={galleryViewportRef}
                  data-work-gallery="tablet"
                  className={`relative min-w-0 flex-1 ${
                    still ? "" : "h-full overflow-hidden"
                  }`}
                >
                  {!still && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-7 bg-gradient-to-b from-[#071607] via-[#071607]/60 to-transparent"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-9 bg-gradient-to-t from-[#071607] via-[#071607]/55 to-transparent"
                      />
                    </>
                  )}
                  <div className="grid grid-cols-[1.06fr_0.94fr] items-start gap-4">
                    {tabletColumns.map((colItems, colIdx) => (
                      <div
                        key={colIdx}
                        data-tablet-col={colIdx}
                        className="flex flex-col gap-4 will-change-transform"
                      >
                        {colItems.map((item) => (
                          <PortfolioShowcaseCard key={item.id} item={item} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {mode === "mobile" && (
          <div className="mx-auto max-w-[480px] px-4 sm:px-6">
            {/* ONE solid deep forest-green matte panel in natural vertical flow */}
            <div
              data-work-panel
              className="rounded-[32px] border border-[#142D0B]/85 bg-[#071607] px-4 pb-8 pt-7 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_26px_56px_-30px_rgba(3,9,3,0.42)] sm:rounded-[36px] sm:px-6 sm:pb-9 sm:pt-8"
            >
              {renderPanelHeader(true)}

              {/* TOP — Prominent Centered Motion Brew iPhone Mockup with preserved 365:740 aspect ratio */}
              <div className="flex justify-center px-1">
                <PixelPhoneFrame
                  showHomeIndicator
                  chassisTone="dark-surface"
                  className="aspect-[365/740] w-full max-w-[336px]"
                  screenClassName="bg-[#F4F5F0]"
                >
                  {renderPhoneScreen()}
                </PixelPhoneFrame>
              </div>

              {/* BELOW — Active Category Natural-Color 2-Column Media Grid with Breathing Room */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeCategory.id}
                  initial={still ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={still ? undefined : { opacity: 0, y: -6 }}
                  transition={{
                    duration: still ? 0 : PSN_DURATION.fast,
                    ease: PSN_EASE,
                  }}
                  className="mt-8 grid grid-cols-2 items-start gap-3.5"
                >
                  {activeCategoryItems.map((item) => (
                    <PortfolioShowcaseCard
                      key={item.id}
                      item={item}
                      compactWidth
                    />
                  ))}
                </motion.div>
              </AnimatePresence>

              <div className="mt-7 flex justify-end">
                <button
                  type="button"
                  onClick={() => syncActiveIndex(nextCategoryIndex)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#24500B] bg-[#142D0B] px-4 py-2.5 font-display text-[0.8rem] font-medium text-[#F4F5F0] transition-colors hover:bg-[#24500B]"
                >
                  Next: {nextMobileCategory.label}
                  <ArrowUpRight className="size-3.5 text-[#B7FF00]" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

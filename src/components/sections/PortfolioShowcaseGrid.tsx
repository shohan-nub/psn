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
import { FeaturedProjectPreview } from "@/components/portfolio/StudioWorkCard";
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
  const navPillId = React.useId();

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
  const activeCategoryFullName = `${activeCategory.titleLead} ${activeCategory.titleAccent}`;

  const activeCategoryItems = React.useMemo(
    () => getItemsByCategory(activeCategory.id, items),
    [activeCategory.id, items],
  );
  const featuredItem = React.useMemo(
    () =>
      activeCategoryItems.find((item) => item.featured) ??
      activeCategoryItems[0],
    [activeCategoryItems],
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
          const startOffsets = mode === "desktop" ? [40, 102, 24] : [32, 82];
          const extraEndOffsets = mode === "desktop" ? [0, 38, -16] : [0, 26];

          const getViewportH = () => Math.max(480, viewport.clientHeight);
          const getColTravel = (el: HTMLElement, idx: number) => {
            const baseTravel = Math.max(
              0,
              el.scrollHeight - getViewportH() + 56,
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

  const nextMobileIndex = (safeIndex + 1) % categories.length;
  const nextMobileCategory = categories[nextMobileIndex]!;

  /**
   * Art-directed Creative Studio Portfolio interface inside `PixelPhoneFrame`.
   * Zero counters, progress bars, or dashboard statistics — pure editorial
   * typography, generous whitespace, full-bleed featured project preview, and
   * minimal category navigation.
   */
  const renderPhoneScreen = (compact = false) => (
    <div
      className={`flex h-full flex-col justify-between bg-[#F4F5F0] text-[#071607] ${
        compact ? "px-4 pb-6 pt-12" : "px-5 pb-7 pt-[50px]"
      }`}
    >
      {/* Top: Minimal PSN Studio identity + editorial heading + featured project preview */}
      <div>
        {/* Whisper-quiet studio identity header */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 font-display text-[0.64rem] font-semibold uppercase tracking-[0.2em] text-[#071607]/62">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/15"
            />
            PSN Studio
          </span>
          <span className="font-serif text-[0.72rem] italic text-[#071607]/42">
            Archive
          </span>
        </div>

        {/* Strong editorial portfolio heading + refined active description */}
        <div className={compact ? "mt-3.5" : "mt-4"}>
          <h3
            className={`font-display font-semibold leading-[1.04] tracking-[-0.035em] text-[#071607] ${
              compact ? "text-[1.45rem]" : "text-[1.6rem] xl:text-[1.72rem]"
            }`}
          >
            Creative{" "}
            <span className="font-serif font-medium italic tracking-[-0.015em] text-[#142D0B]">
              Portfolio
            </span>
          </h3>

          <div
            className={
              compact ? "mt-2 min-h-[58px]" : "mt-2.5 min-h-[64px]"
            }
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={activeCategory.id}
                data-active-category={activeCategory.id}
                initial={still ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={still ? undefined : { opacity: 0, y: -3 }}
                transition={{
                  duration: still ? 0 : PSN_DURATION.fast,
                  ease: PSN_EASE,
                }}
                className={`font-sans leading-[1.52] text-[#071607]/64 ${
                  compact ? "text-[0.72rem]" : "text-[0.77rem] xl:text-[0.79rem]"
                }`}
              >
                {activeCategory.description}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        {/* Full-bleed editorial featured-project card */}
        <div className={compact ? "mt-3.5" : "mt-4"}>
          <FeaturedProjectPreview
            item={featuredItem}
            categoryLabel={activeCategoryFullName}
            compact={compact}
            still={still}
          />
        </div>
      </div>

      {/* Bottom: Minimal, airy editorial category selector */}
      <nav
        aria-label="Filter work by category"
        className="border-t border-[#071607]/[0.08] pt-3"
      >
        <ul className="flex flex-col gap-1">
          {categories.map((cat, idx) => {
            const isActive = idx === safeIndex;
            const fullName = `${cat.titleLead} ${cat.titleAccent}`;
            return (
              <li key={cat.id} className="relative">
                <button
                  type="button"
                  onClick={() => handleSelectCategory(idx)}
                  aria-current={isActive ? "true" : undefined}
                  className={`relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3.5 py-2 text-left outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#071607]/35 ${
                    isActive
                      ? "text-[#F4F5F0]"
                      : "text-[#071607]/58 hover:text-[#071607]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${navPillId}-${mode}`}
                      transition={{
                        duration: still ? 0 : 0.34,
                        ease: PSN_EASE,
                      }}
                      className="absolute inset-0 rounded-full bg-[#071607]"
                    />
                  )}

                  <span
                    className={`relative z-10 truncate font-display tracking-[-0.015em] ${
                      isActive ? "font-medium" : "font-normal"
                    } ${compact ? "text-[0.77rem]" : "text-[0.82rem]"}`}
                  >
                    {fullName}
                  </span>

                  <span
                    aria-hidden="true"
                    className={`relative z-10 size-1.5 shrink-0 rounded-full transition-colors duration-200 ${
                      isActive ? "bg-[#B7FF00]" : "bg-[#071607]/16"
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
                : "h-screen py-6 supports-[height:100svh]:h-[100svh] lg:py-8 xl:py-10"
            }`}
          >
            {/* ONE solid deep forest-green matte panel with generous outer & interior breathing room */}
            <div
              data-work-panel
              className={`relative flex w-full overflow-hidden rounded-[38px] border border-[#142D0B]/85 bg-[#071607] px-8 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_32px_72px_-36px_rgba(3,9,3,0.42),0_12px_28px_-16px_rgba(3,9,3,0.2)] lg:gap-14 lg:rounded-[46px] lg:px-12 xl:gap-20 xl:px-16 ${
                still
                  ? "items-start py-12"
                  : "h-full max-h-[820px] min-h-[620px] items-center"
              }`}
            >
              {/* LEFT SIDE — Stationary Motion Brew PixelPhoneFrame with Editorial Portfolio UI */}
              <aside
                data-work-sticky
                aria-label="Portfolio categories"
                className={`flex shrink-0 justify-center ${
                  still
                    ? "sticky top-[10svh] self-start py-2"
                    : "h-full items-center py-6"
                }`}
              >
                <PixelPhoneFrame
                  showHomeIndicator
                  className="h-[596px] w-[300px] xl:h-[min(636px,calc(100svh-128px))] xl:min-h-[580px] xl:w-[322px]"
                  screenClassName="bg-[#F4F5F0]"
                >
                  {renderPhoneScreen(false)}
                </PixelPhoneFrame>
              </aside>

              {/* RIGHT SIDE — Spacious 3-Column Natural-Color Portfolio Gallery */}
              <div
                ref={galleryViewportRef}
                data-work-gallery="desktop"
                className={`relative min-w-0 flex-1 ${
                  still ? "" : "h-full overflow-hidden"
                }`}
              >
                <div className="grid grid-cols-[1.08fr_1fr_0.94fr] items-start gap-6 xl:gap-7">
                  {desktopColumns.map((colItems, colIdx) => (
                    <div
                      key={colIdx}
                      data-work-col={colIdx}
                      className="flex flex-col gap-6 will-change-transform xl:gap-7"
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
        )}

        {mode === "tablet" && (
          <div
            ref={pinStageRef}
            data-work-pin-stage="tablet"
            className={`mx-auto flex w-full max-w-[1024px] items-center justify-center px-6 ${
              still
                ? "py-5"
                : "h-screen py-6 supports-[height:100svh]:h-[100svh]"
            }`}
          >
            {/* ONE solid deep forest-green matte panel for tablet */}
            <div
              data-work-panel
              className={`relative flex w-full gap-8 overflow-hidden rounded-[36px] border border-[#142D0B]/85 bg-[#071607] px-7 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_28px_64px_-32px_rgba(3,9,3,0.4)] ${
                still
                  ? "items-start py-9"
                  : "h-full max-h-[780px] min-h-[610px] items-center"
              }`}
            >
              {/* LEFT SIDE — Stationary Compact iPhone Mockup */}
              <aside
                data-work-sticky
                aria-label="Portfolio categories"
                className={`flex shrink-0 justify-center ${
                  still
                    ? "sticky top-[10svh] self-start py-2"
                    : "h-full items-center py-5"
                }`}
              >
                <PixelPhoneFrame
                  showHomeIndicator
                  className="h-[572px] w-[274px]"
                  screenClassName="bg-[#F4F5F0]"
                >
                  {renderPhoneScreen(true)}
                </PixelPhoneFrame>
              </aside>

              {/* RIGHT SIDE — Spacious 2-Column Asymmetric Media Gallery */}
              <div
                ref={galleryViewportRef}
                data-work-gallery="tablet"
                className={`relative min-w-0 flex-1 ${
                  still ? "" : "h-full overflow-hidden"
                }`}
              >
                <div className="grid grid-cols-[1.06fr_0.94fr] items-start gap-5">
                  {tabletColumns.map((colItems, colIdx) => (
                    <div
                      key={colIdx}
                      data-tablet-col={colIdx}
                      className="flex flex-col gap-5 will-change-transform"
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
        )}

        {mode === "mobile" && (
          <div className="mx-auto max-w-[480px] px-4 sm:px-6">
            {/* ONE solid deep forest-green matte panel in natural vertical flow */}
            <div
              data-work-panel
              className="rounded-[32px] border border-[#142D0B]/85 bg-[#071607] px-5 pb-8 pt-7 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_26px_56px_-30px_rgba(3,9,3,0.42)] sm:rounded-[36px] sm:px-6 sm:pb-9 sm:pt-8"
            >
              {/* TOP — Centered Motion Brew iPhone Mockup with Editorial Portfolio UI */}
              <div className="flex justify-center">
                <PixelPhoneFrame
                  showHomeIndicator
                  className="h-[578px] w-full max-w-[318px]"
                  screenClassName="bg-[#F4F5F0]"
                >
                  {renderPhoneScreen(true)}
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
                  className="mt-9 grid grid-cols-2 items-start gap-3.5"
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
                  onClick={() => syncActiveIndex(nextMobileIndex)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#24500B] bg-[#142D0B] px-4 py-2.5 font-display text-[0.8rem] font-medium text-[#F4F5F0] transition-colors hover:bg-[#24500B]"
                >
                  Next: {nextMobileCategory.titleLead}{" "}
                  {nextMobileCategory.titleAccent}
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

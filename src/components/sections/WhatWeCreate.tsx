"use client";

import * as React from "react";
import { useRef } from "react";
import dynamic from "next/dynamic";
import { CmsMediaView } from "@/components/cms/CmsMediaView";
import type { SpatialItem } from "@/components/spatial-gallery";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import {
  PRISM_COVER_EVENT,
  PSN_GSAP_EASE,
  scheduleIdleTask,
  SPATIAL_PAUSE_EVENT,
  useHydratedReducedMotion,
  useNearViewport,
} from "@/lib/motion";
import { prefetchModuleOnce } from "@/lib/webgl";

const loadSpatialGallery = () => import("@/components/spatial-gallery");

const SpatialGallery = dynamic(
  () => loadSpatialGallery().then((m) => m.SpatialGallery),
  { ssr: false },
);

// Pure GPU `clip-path: inset(...)` resting geometry matching the exact
// 33.5% × 76svh centered gallery card with crisp circular 32px corners —
// zero per-frame `border-radius` repaint and zero anisotropic counter-scale distortion.
const REST_SCALE_X = 0.335;
const REST_SCALE_Y = 0.76;
const REST_INSET_X = (1 - REST_SCALE_X) / 2; // 0.3325 (33.25% each side)
const REST_INSET_Y = (1 - REST_SCALE_Y) / 2; // 0.12   (12% top/bottom)
const REST_INNER_ZOOM = 0.92;
const REST_RADIUS = 32;
const REST_CLIP_PATH = `inset(${(REST_INSET_Y * 100).toFixed(2)}% ${(REST_INSET_X * 100).toFixed(2)}% round ${REST_RADIUS}px)`;
const REST_INNER_TRANSFORM = `scale3d(${REST_INNER_ZOOM}, ${REST_INNER_ZOOM}, 1)`;

/**
 * Pure text-only frosted matte glass side card (stationary — never animated away).
 */
function MatteGlassTextCard({
  num,
  title,
  description,
  dataAttr,
  media = null,
  slotKey,
  className = "",
}: {
  num: "01" | "03";
  title: string;
  description: string;
  dataAttr: "left" | "right";
  media?: ResolvedSlotMedia | null;
  slotKey: string;
  className?: string;
}) {
  return (
    <article
      data-side-card={dataAttr}
      className={`matte-glass-card relative flex flex-col justify-between overflow-hidden rounded-[28px] p-8 sm:rounded-[32px] sm:p-9 lg:p-10 xl:p-11 ${className}`}
    >
      {/* Optional CMS-managed background image or looping video */}
      {media && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 overflow-hidden"
        >
          <CmsMediaView
            media={media}
            alt={title}
            data-cms-slot={`what_we_create.${slotKey}`}
            className="size-full object-cover opacity-55"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#030903]/45 via-[#071607]/55 to-[#030903]/88" />
        </div>
      )}

      {/* Fine satin frosted micro-grain (direct low-opacity overlay avoids
          per-frame mix-blend backdrop readback over animated PrismFlow) */}
      <div
        aria-hidden="true"
        className="matte-grain pointer-events-none absolute inset-0 -z-10 opacity-[0.045]"
      />
      {/* Subtle internal light scattering across upper frosted pane */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-1/2 bg-[radial-gradient(85%_95%_at_50%_0%,rgb(213_255_105/0.065),transparent_72%)]"
      />

      {/* Subtle editorial serif index near top (Playfair Display Italic accent) */}
      <span className="font-serif text-[4.1rem] font-medium italic leading-none tracking-[-0.03em] text-[#F7F9F4]/[0.20] sm:text-[4.65rem] xl:text-[5.25rem]">
        {num}
      </span>

      {/* Crisp Space Grotesk heading & description anchored cleanly near bottom */}
      <div className="mt-16 sm:mt-20 lg:mt-0">
        <h2 className="font-display text-[1.22rem] font-semibold uppercase tracking-[0.08em] text-[#F7F9F4] sm:text-[1.32rem] xl:text-[1.42rem]">
          {title}
        </h2>
        <p className="mt-3.5 max-w-[34ch] font-sans text-[0.95rem] leading-[1.68] text-[#F7F9F4]/74 xl:text-[1rem]">
          {description}
        </p>
      </div>
    </article>
  );
}

/**
 * Shared Spatial Gallery interior surface (soft white/ash studio environment
 * #F4F5F0 / #EAEDE5 with subtle PSN lime-green accents, natural media colors,
 * strictly non-interactive and autonomously moving).
 */
function SpatialGalleryInterior({
  desktopScaled = false,
  mounted = true,
  paused = false,
  items,
  className = "",
}: {
  desktopScaled?: boolean;
  mounted?: boolean;
  paused?: boolean;
  items?: SpatialItem[];
  className?: string;
}) {
  return (
    <div
      className={`spatial-card-ash relative h-full w-full overflow-hidden ${className}`}
    >
      {/* Soft sage-lime atmospheric perimeter accent blending cleanly into #F4F5F0 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 56% at 50% 50%, rgb(255 255 255 / 0.52) 0%, transparent 64%), radial-gradient(75% 42% at 50% 0%, rgb(183 255 0 / 0.08) 0%, transparent 66%)",
        }}
      />

      {/* Official Motion Brew Spatial Gallery — single active WebGL instance only */}
      <div
        data-gallery-scale={desktopScaled ? "" : undefined}
        className="h-full w-full origin-center will-change-transform"
      >
        {mounted && (
          <SpatialGallery
            items={items && items.length > 0 ? items : undefined}
            theme="ash"
            paused={paused}
            interactive={false}
            drag={false}
            captureScroll={false}
            followPageScroll={false}
            parallax={0}
            caption={false}
            autoMove={true}
            speed={0.78}
            count={104}
            radius={3.55}
            core={0.69}
            spacing={0.21}
            size={0.94}
            facing="funnel"
            funnel={0.78}
            spiral={true}
            twist={0.32}
            corner={0.18}
            fog={0.8}
            className="h-full w-full"
          />
        )}
      </div>

      {/* Delicate lime-tinted top glass accent hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[18%] top-0 z-20 h-px bg-gradient-to-r from-transparent via-[#B7FF00]/55 to-transparent"
      />
    </div>
  );
}

/**
 * Architectural editorial bridge lockup: "Creative Craft, Engineered to Perform."
 * Uses line-by-line overflow-masked typography in Space Grotesk paired with
 * Playfair Display Italic on "Perform." accented by a crisp `#B7FF00` baseline
 * sweep, framed cleanly by minimal top and bottom structural hairlines so the
 * transition bridges SpatialGallery directly into the Capabilities grid with
 * zero empty-feeling void.
 */
function CinematicTitleCopy({
  id,
  revealed = true,
  scrubbed = false,
  className = "",
}: {
  id?: string;
  /** Used on mobile/tablet pure CSS reveal (`scrubbed = false`). */
  revealed?: boolean;
  /** When true (desktop GSAP scrubbed), GSAP drives line masks & hairlines directly. */
  scrubbed?: boolean;
  className?: string;
}) {
  const cssLine = (delayClass: string) =>
    scrubbed
      ? ""
      : `transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${delayClass} ${
          revealed ? "translate-y-0 opacity-100" : "translate-y-[108%] opacity-0"
        }`;

  const cssRule = scrubbed
    ? ""
    : `transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
        revealed ? "scale-x-100" : "scale-x-0"
      }`;

  return (
    <div
      data-creative-bridge
      className={`mx-auto flex w-full max-w-[1060px] flex-col items-center text-center ${className}`}
    >
      {/* Subtle architectural top bridge hairline */}
      <div
        data-bridge-rule-top
        aria-hidden="true"
        className={`mb-5 h-px w-full max-w-[440px] origin-center bg-gradient-to-r from-transparent via-[#071607]/20 to-transparent sm:mb-6 sm:max-w-[560px] ${cssRule}`}
      />

      <h2
        id={id}
        className="font-display text-[clamp(2.2rem,5.2vw,4.85rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-[#071607]"
      >
        {/* Line 1 — Masked editorial reveal */}
        <span className="block overflow-hidden pb-[0.06em]">
          <span
            data-bridge-line="1"
            className={`inline-block will-change-[transform,opacity] ${cssLine("delay-0")}`}
          >
            Creative Craft,
          </span>
        </span>

        {/* Line 2 — Masked editorial reveal + Playfair Display Italic Perform. with lime accent */}
        <span className="block overflow-hidden pb-[0.14em]">
          <span
            data-bridge-line="2"
            className={`inline-block will-change-[transform,opacity] ${cssLine("delay-100")}`}
          >
            Engineered to{" "}
            <span
              data-perform-word
              className="relative inline-block pr-[0.08em] font-serif font-semibold italic tracking-[-0.02em] text-[#142D0B]"
            >
              <span className="relative z-10">Perform.</span>
              <span
                data-perform-accent
                aria-hidden="true"
                className={`absolute -inset-x-[0.04em] bottom-[0.06em] -z-0 h-[0.22em] origin-left rounded-full bg-[#B7FF00] ${
                  scrubbed
                    ? ""
                    : `transition-transform duration-700 delay-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                        revealed ? "scale-x-100" : "scale-x-0"
                      }`
                }`}
              />
            </span>
          </span>
        </span>
      </h2>

      {/* Subtle architectural bottom bridge hairline leading directly into the capabilities cards */}
      <div
        data-bridge-rule-bottom
        aria-hidden="true"
        className={`mt-5 h-px w-full max-w-[320px] origin-center bg-gradient-to-r from-transparent via-[#071607]/16 to-transparent sm:mt-6 sm:max-w-[420px] ${cssRule}`}
      />
    </div>
  );
}

export interface WhatWeCreateProps {
  videoProductionMedia?: ResolvedSlotMedia | null;
  digitalMarketingMedia?: ResolvedSlotMedia | null;
  spatialItems?: SpatialItem[];
}

export function WhatWeCreate({
  videoProductionMedia = null,
  digitalMarketingMedia = null,
  spatialItems,
}: WhatWeCreateProps = {}) {
  const sectionRef = useRef<HTMLElement>(null);
  const desktopStageRef = useRef<HTMLDivElement>(null);
  const desktopGalleryTriggerRef = useRef<HTMLDivElement>(null);
  const mobileGalleryTriggerRef = useRef<HTMLDivElement>(null);
  const mobileTitleRef = useRef<HTMLDivElement>(null);
  // Mount only ONE SpatialGallery WebGL context AND gate it on the actual
  // gallery card element (below the fold at scrollY = 0 on desktop & mobile)
  // so zero offscreen textures or SpatialGallery JS load on initial page paint.
  const [isDesktop, setIsDesktop] = React.useState<boolean | null>(null);
  const [scrollInteracted, setScrollInteracted] = React.useState(false);
  const still = useHydratedReducedMotion();
  const nearDesktopGallery = useNearViewport(desktopGalleryTriggerRef, "40px 0px");
  const nearMobileGallery = useNearViewport(mobileGalleryTriggerRef, "80px 0px");
  const mobileTitleSeen = useNearViewport(mobileTitleRef, "-40px 0px");
  const mobileTitleShown = still || mobileTitleSeen;
  const scrollReady =
    scrollInteracted || nearDesktopGallery || nearMobileGallery;

  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.dispatchEvent(
        new CustomEvent(PRISM_COVER_EVENT, { detail: { covered: false } }),
      );
      window.dispatchEvent(
        new CustomEvent(SPATIAL_PAUSE_EVENT, { detail: { paused: false } }),
      );
    };
  }, []);

  // Defer GSAP + ScrollTrigger (~127 KB raw JS + synchronous pin-spacer layout
  // measurement) AND SpatialGallery module-only prefetching until user intent.
  // Module prefetch warms the JS cache strictly WITHOUT mounting a WebGL canvas.
  React.useEffect(() => {
    if (scrollReady) return;
    let rafId = 0;
    let cancelIdleWarm: (() => void) | null = null;

    const prefetchGalleryModule = () => {
      prefetchModuleOnce("spatial-gallery", loadSpatialGallery);
    };
    const activateNow = () => {
      prefetchGalleryModule();
      setScrollInteracted(true);
    };
    const activateIdle = () => {
      if (cancelIdleWarm) return;
      cancelIdleWarm = scheduleIdleTask(() => {
        cancelIdleWarm = null;
        prefetchGalleryModule();
        setScrollInteracted(true);
      }, 320);
    };

    if (window.scrollY > 12 || Boolean(window.location.hash)) {
      rafId = window.requestAnimationFrame(activateNow);
      return () => window.cancelAnimationFrame(rafId);
    }

    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "ArrowDown" ||
        e.key === "PageDown" ||
        e.key === "Space" ||
        e.key === " " ||
        e.key === "End"
      ) {
        activateNow();
      }
    };

    // Pointer/touch intent warms modules on an idle slice (never colliding with
    // the Hero LiquidGlassRing first pointer sweep); explicit scroll activates
    // immediately; and a calm post-Hero background idle timer pre-initializes
    // the WhatWeCreate pin-spacer after Hero boot so the very first scroll frame
    // never pays a 65ms mid-scroll pin-spacer DOM insertion & layout penalty.
    const postHeroTimer = window.setTimeout(() => {
      prefetchModuleOnce("gsap-sync", () => import("@/lib/gsap-sync"));
      activateIdle();
    }, 1050);

    window.addEventListener("pointermove", activateIdle, { passive: true, once: true });
    window.addEventListener("touchstart", activateIdle, { passive: true, once: true });
    window.addEventListener("scroll", activateNow, { passive: true, once: true });
    window.addEventListener("wheel", activateNow, { passive: true, once: true });
    window.addEventListener("touchmove", activateNow, { passive: true, once: true });
    window.addEventListener("keydown", onKey, { passive: true });
    return () => {
      window.clearTimeout(postHeroTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      cancelIdleWarm?.();
      window.removeEventListener("pointermove", activateIdle);
      window.removeEventListener("touchstart", activateIdle);
      window.removeEventListener("scroll", activateNow);
      window.removeEventListener("wheel", activateNow);
      window.removeEventListener("touchmove", activateNow);
      window.removeEventListener("keydown", onKey);
    };
  }, [scrollReady]);

  // Desktop-only GSAP ScrollTrigger pinned choreography (>= 1024px).
  // Mobile/Tablet (< 1024px) uses a pure GPU CSS IntersectionObserver reveal
  // for `mobileTitleRef`, eliminating mobile ScrollTrigger scroll-event overhead.
  React.useEffect(() => {
    if (!scrollReady || isDesktop !== true) return;
    let cancelled = false;
    let cancelPinSetup: (() => void) | null = null;
    let mm: { revert: () => void } | null = null;

    void import("@/lib/gsap-sync").then(
      ({ ensureGsapScrollTrigger, scheduleIdlePinSetup }) => {
        if (cancelled) return;
        const { gsap } = ensureGsapScrollTrigger();

        // Separate GSAP script evaluation from pin-spacer DOM construction via
        // the serialized idle pin queue so Hero VSync cadence stays smooth.
        cancelPinSetup = scheduleIdlePinSetup(() => {
          cancelPinSetup = null;
          if (cancelled) return;
          mm = gsap.matchMedia();

          // Desktop (>= 1024px) + motion enabled:
          // Continuous two-stage scroll choreography with zero velocity shock:
          //  A. Pre-pin approach (`top 92% -> top top`): gentle GPU glide settles
          //     the card composition as it rises below Hero before pinning.
          //  B. Pinned expansion (`top top`, `+=164%`, `scrub: 0.52`):
          //     1. (0.00 -> 0.66) S-curve eased `clip-path: inset(...)` + uniform
          //        `scale3d` expansion to edge-to-edge fullscreen (zero border-radius
          //        repaint, pixel-locked corner badges, unified ash backdrop dissolve).
          //     2. (0.66 -> 0.88) Clean Spatial Gallery handoff behind #F4F5F0 veil
          //        (ref-based WebGL pause event — zero React re-renders mid-scroll).
          //     3. (0.70 -> 1.12) Masked editorial title reveal.
          //     4. (1.12 -> 1.56) Smooth upward glide into crown above Capabilities.
          (mm as ReturnType<typeof gsap.matchMedia>).add(
            "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
            () => {
              const stage = desktopStageRef.current;
              if (!stage) return;

              const q = gsap.utils.selector(stage);
              const centerCard = q("[data-center-card]")[0];
              const sideCardsLayer = q("[data-side-cards-layer]")[0];
              const centerWindow = q("[data-center-window]")[0];
              const galleryCounter = q("[data-gallery-counter]")[0];
              const galleryScale = q("[data-gallery-scale]")[0];
              const centerShadow = q("[data-center-shadow]")[0];
              const badgeTl = q("[data-badge-tl]")[0];
              const accentTr = q("[data-accent-tr]")[0];
              const ashTransition = q("[data-ash-transition]")[0];
              const titleVeil = q("[data-title-veil]")[0];
              const titleWrap = q("[data-cinematic-title]")[0];
              const bridgeRuleTop = q("[data-bridge-rule-top]")[0];
              const bridgeRuleBottom = q("[data-bridge-rule-bottom]")[0];
              const bridgeLine1 = q("[data-bridge-line='1']")[0];
              const bridgeLine2 = q("[data-bridge-line='2']")[0];
              const performAccent = q("[data-perform-accent]")[0];
              if (!centerWindow || !galleryCounter || !galleryScale) return;

              // Pre-pin approach glide: removes the abrupt static -> pinned shock
              // as the user scrolls down from Hero into #services.
              const approachTargets = [centerCard, centerShadow].filter(
                (el): el is HTMLElement => Boolean(el),
              );
              if (approachTargets.length > 0) {
                gsap.fromTo(
                  approachTargets,
                  { y: 26, scale: 0.965, force3D: true },
                  {
                    y: 0,
                    scale: 1,
                    ease: "none",
                    force3D: true,
                    scrollTrigger: {
                      trigger: stage,
                      start: "top 92%",
                      end: "top top",
                      scrub: 0.32,
                      invalidateOnRefresh: true,
                    },
                  },
                );
              }
              if (sideCardsLayer) {
                gsap.fromTo(
                  sideCardsLayer,
                  { y: 16, force3D: true },
                  {
                    y: 0,
                    ease: "none",
                    force3D: true,
                    scrollTrigger: {
                      trigger: stage,
                      start: "top 92%",
                      end: "top top",
                      scrub: 0.32,
                      invalidateOnRefresh: true,
                    },
                  },
                );
              }

              // Pure GPU `clip-path: inset(...)` + uniform `scale3d` expansion:
              // zero per-frame `border-radius` style repaint, zero anisotropic
              // stretching, and 100% pixel-locked badge/shadow synchronization.
              const expandState = { p: 0 };
              let lastAppliedP = -1;
              let stageW = stage.clientWidth;
              let stageH = stage.clientHeight;
              let lastPrismCovered = false;
              let lastGalleryPaused = false;

              const applyExpansion = (force = false) => {
                const p = expandState.p;
                if (!force && Math.abs(p - lastAppliedP) < 0.00025) return;
                lastAppliedP = p;

                const inv = 1 - p;
                const insetX = Math.max(0, stageW * REST_INSET_X * inv);
                const insetY = Math.max(0, stageH * REST_INSET_Y * inv);
                const radius = Math.max(0, REST_RADIUS * inv);
                const clipValue =
                  p >= 0.996
                    ? "inset(0px round 0px)"
                    : `inset(${insetY.toFixed(2)}px ${insetX.toFixed(2)}px round ${radius.toFixed(2)}px)`;

                centerWindow.style.clipPath = clipValue;
                centerWindow.style.setProperty("-webkit-clip-path", clipValue);

                const zoom = REST_INNER_ZOOM + (1 - REST_INNER_ZOOM) * p;
                galleryCounter.style.transform = `scale3d(${zoom.toFixed(5)}, ${zoom.toFixed(5)}, 1)`;

                const moveX = stageW * REST_INSET_X * p;
                const moveY = stageH * REST_INSET_Y * p;
                if (badgeTl) {
                  badgeTl.style.transform = `translate3d(${(-moveX).toFixed(2)}px, ${(-moveY).toFixed(2)}px, 0)`;
                }
                if (accentTr) {
                  accentTr.style.transform = `translate3d(${moveX.toFixed(2)}px, ${(-moveY).toFixed(2)}px, 0)`;
                }
                if (centerShadow) {
                  centerShadow.style.opacity = Math.max(
                    0,
                    0.92 * (1 - p * 1.9),
                  ).toFixed(3);
                }
              };
              applyExpansion(true);

              gsap.set(galleryScale, {
                scale: 1,
                autoAlpha: 1,
                transformOrigin: "50% 50%",
                force3D: true,
              });
              if (badgeTl) gsap.set(badgeTl, { opacity: 1 });
              if (accentTr) gsap.set(accentTr, { opacity: 1 });
              if (ashTransition) gsap.set(ashTransition, { opacity: 0 });
              if (titleVeil) gsap.set(titleVeil, { opacity: 0 });
              if (titleWrap) {
                gsap.set(titleWrap, {
                  scale: 0.94,
                  opacity: 1,
                  y: 28,
                  transformOrigin: "50% 50%",
                  force3D: true,
                });
              }
              if (bridgeRuleTop) gsap.set(bridgeRuleTop, { scaleX: 0, force3D: true });
              if (bridgeRuleBottom) gsap.set(bridgeRuleBottom, { scaleX: 0, force3D: true });
              if (bridgeLine1) gsap.set(bridgeLine1, { yPercent: 108, opacity: 0, force3D: true });
              if (bridgeLine2) gsap.set(bridgeLine2, { yPercent: 108, opacity: 0, force3D: true });
              if (performAccent) gsap.set(performAccent, { scaleX: 0, force3D: true });

              const syncOcclusion = (timelineTime: number) => {
                // Pause PrismFlow once ashTransition fully covers the viewport.
                const prismCovered = timelineTime >= 0.64;
                if (prismCovered !== lastPrismCovered) {
                  lastPrismCovered = prismCovered;
                  window.dispatchEvent(
                    new CustomEvent(PRISM_COVER_EVENT, {
                      detail: { covered: prismCovered },
                    }),
                  );
                }
                // Pause SpatialGallery WebGL via ref event (zero React re-renders mid-scroll).
                const shouldPauseGallery = timelineTime >= 0.9;
                if (shouldPauseGallery !== lastGalleryPaused) {
                  lastGalleryPaused = shouldPauseGallery;
                  window.dispatchEvent(
                    new CustomEvent(SPATIAL_PAUSE_EVENT, {
                      detail: { paused: shouldPauseGallery },
                    }),
                  );
                }
              };

              const tl = gsap.timeline({
                onUpdate: () => syncOcclusion(tl.time()),
                onReverseComplete: () => syncOcclusion(0),
                onComplete: () => syncOcclusion(1.64),
                scrollTrigger: {
                  trigger: stage,
                  start: "top top",
                  end: "+=164%",
                  pin: true,
                  scrub: 0.52,
                  anticipatePin: 1,
                  invalidateOnRefresh: true,
                  onRefreshInit: () => {
                    stageW = stage.clientWidth;
                    stageH = stage.clientHeight;
                  },
                  onRefresh: () => {
                    stageW = stage.clientWidth;
                    stageH = stage.clientHeight;
                    applyExpansion(true);
                  },
                  onLeaveBack: () => syncOcclusion(0),
                  onLeave: () => syncOcclusion(1.64),
                },
              });

              // --- BEAT 1 (0.00 -> 0.66): Smooth S-curve GPU clip-path fullscreen expansion ---
              tl.to(
                expandState,
                {
                  p: 1,
                  ease: "power2.inOut",
                  duration: 0.66,
                  onUpdate: () => applyExpansion(false),
                },
                0,
              );

              if (ashTransition) {
                tl.to(
                  ashTransition,
                  {
                    opacity: 1,
                    ease: "power1.inOut",
                    duration: 0.54,
                  },
                  0.1,
                );
              }

              // --- BEAT 2 (0.66 -> 0.90): Clean Spatial Gallery handoff ---
              if (badgeTl) {
                tl.to(badgeTl, { opacity: 0, ease: PSN_GSAP_EASE.settle, duration: 0.14 }, 0.64);
              }
              if (accentTr) {
                tl.to(accentTr, { opacity: 0, ease: PSN_GSAP_EASE.settle, duration: 0.14 }, 0.64);
              }

              tl.to(
                galleryScale,
                {
                  scale: 1.06,
                  autoAlpha: 0,
                  ease: PSN_GSAP_EASE.inOut,
                  duration: 0.24,
                },
                0.66,
              );

              if (titleVeil) {
                tl.to(
                  titleVeil,
                  {
                    opacity: 1,
                    ease: PSN_GSAP_EASE.inOut,
                    duration: 0.22,
                  },
                  0.68,
                );
              }

              // --- BEAT 3 (0.72 -> 1.14): Progressive line-by-line masked editorial bridge ---
              if (titleWrap) {
                tl.to(
                  titleWrap,
                  {
                    scale: 1,
                    y: 0,
                    ease: PSN_GSAP_EASE.out,
                    duration: 0.36,
                  },
                  0.72,
                );
              }

              if (bridgeRuleTop) {
                tl.to(
                  bridgeRuleTop,
                  { scaleX: 1, ease: PSN_GSAP_EASE.out, duration: 0.28 },
                  0.74,
                );
              }

              if (bridgeLine1) {
                tl.to(
                  bridgeLine1,
                  { yPercent: 0, opacity: 1, ease: PSN_GSAP_EASE.out, duration: 0.26 },
                  0.76,
                );
              }

              if (bridgeLine2) {
                tl.to(
                  bridgeLine2,
                  { yPercent: 0, opacity: 1, ease: PSN_GSAP_EASE.out, duration: 0.28 },
                  0.84,
                );
              }

              if (performAccent) {
                tl.to(
                  performAccent,
                  { scaleX: 1, ease: PSN_GSAP_EASE.out, duration: 0.24 },
                  0.94,
                );
              }

              if (bridgeRuleBottom) {
                tl.to(
                  bridgeRuleBottom,
                  { scaleX: 1, ease: PSN_GSAP_EASE.out, duration: 0.26 },
                  0.94,
                );
              }

              // --- BEAT 4 (1.14 -> 1.56): Smooth upward glide into crown above Capabilities grid ---
              if (titleWrap) {
                tl.to(
                  titleWrap,
                  {
                    y: () => -(stageH * 0.335),
                    scale: 0.78,
                    ease: PSN_GSAP_EASE.inOut,
                    duration: 0.42,
                  },
                  1.14,
                );
              }

              // Subtle hairline dissolution as the headline settles into the Bento grid crown
              if (bridgeRuleBottom) {
                tl.to(
                  bridgeRuleBottom,
                  { opacity: 0.35, ease: PSN_GSAP_EASE.settle, duration: 0.28 },
                  1.2,
                );
              }

              // Lock total timeline duration to 1.64 (matching end: "+=164%")
              tl.to({}, { duration: 0.08 }, 1.56);
            },
          );
        }, 10);
      },
    );

    return () => {
      cancelled = true;
      cancelPinSetup?.();
      mm?.revert();
    };
  }, [scrollReady, isDesktop]);

  return (
    <section
      id="services"
      ref={sectionRef}
      aria-label="PSN Studio Services and Spatial Showcase"
      className="relative z-10 w-full"
    >
      {/* ================================================================== */}
      {/* DESKTOP (lg+): Continuous dark-to-ash + fullscreen + title finale  */}
      {/* ================================================================== */}
      <div
        ref={desktopStageRef}
        className="relative hidden h-screen w-full items-center justify-center overflow-hidden supports-[height:100svh]:h-[100svh] lg:flex"
      >
        {/* Smooth dark forest-green → permanent soft ash (#F4F5F0) backdrop transition */}
        <div
          data-ash-transition
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 opacity-0 will-change-[opacity]"
          style={{
            background:
              "linear-gradient(180deg, #EAEDE5 0%, #F4F5F0 45%, #F4F5F0 100%)",
          }}
        />

        {/* Stationary Wide Side Matte-Glass Cards (z-10 — subtle approach settle, stationary during expansion) */}
        <div
          data-side-cards-layer
          className="pointer-events-none absolute inset-0 z-10 flex w-full items-center justify-between px-6 will-change-transform xl:px-8"
        >
          <div className="pointer-events-auto w-[30.5%]">
            <MatteGlassTextCard
              num="01"
              title="VIDEO PRODUCTION"
              description="Brand films, product videos, commercials and creative storytelling that bring brands to life."
              dataAttr="left"
              media={videoProductionMedia}
              slotKey="video_production_visual"
              className="h-[62svh] min-h-[450px] max-h-[580px] w-full"
            />
          </div>
          <div className="pointer-events-auto w-[30.5%]">
            <MatteGlassTextCard
              num="03"
              title="DIGITAL MARKETING"
              description="Strategic campaigns, audience targeting and performance-driven marketing that help businesses grow."
              dataAttr="right"
              media={digitalMarketingMedia}
              slotKey="digital_marketing_visual"
              className="h-[62svh] min-h-[450px] max-h-[580px] w-full"
            />
          </div>
        </div>

        {/* Stationary depth shadow behind resting center card (z-[15], opacity-only fade) */}
        <div
          ref={desktopGalleryTriggerRef}
          data-center-shadow
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15] m-auto h-[76svh] w-[33.5%] rounded-[32px] bg-[#030903]/45 shadow-[0_24px_48px_-18px_rgb(0_0_0/0.72),0_0_40px_-20px_rgb(183_255_0/0.2)] will-change-[opacity]"
        />

        {/* True Edge-to-Edge Fullscreen Spatial Gallery Shell (z-20, pure GPU clip-path window) */}
        <div
          data-center-card
          className="pointer-events-none relative z-20 h-screen w-full will-change-transform supports-[height:100svh]:h-[100svh]"
        >
          <div
            data-center-window
            className="relative h-full w-full overflow-hidden will-change-[clip-path]"
            style={{
              clipPath: REST_CLIP_PATH,
              WebkitClipPath: REST_CLIP_PATH,
            }}
          >
            <div
              data-gallery-counter
              className="h-full w-full origin-center will-change-transform"
              style={{ transform: REST_INNER_TRANSFORM }}
            >
              <SpatialGalleryInterior
                desktopScaled
                mounted={nearDesktopGallery && isDesktop === true}
                items={spatialItems}
              />
            </div>
          </div>

          {/* Unscaled 02 studio marker tracking the visible top-left frame corner on GPU */}
          <span
            data-badge-tl
            style={{ left: "calc(33.25% + 22px)", top: "calc(12% + 20px)" }}
            className="pointer-events-none absolute z-[22] inline-flex items-center gap-2 rounded-full border border-[#24500B]/14 bg-[#F4F5F0]/86 px-3 py-1 font-display text-[0.72rem] font-semibold tracking-[0.18em] text-[#030903]/80 backdrop-blur-md will-change-[transform,opacity]"
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[#B7FF00] shadow-[0_0_8px_#B7FF00]"
            />
            02
          </span>

          {/* Unscaled lime hairline accent tracking the visible top-right frame corner on GPU */}
          <span
            data-accent-tr
            aria-hidden="true"
            style={{ right: "calc(33.25% + 22px)", top: "calc(12% + 30px)" }}
            className="pointer-events-none absolute z-[22] h-[2px] w-10 rounded-full bg-gradient-to-r from-[#B7FF00] to-[#24500B]/40 will-change-[transform,opacity]"
          />

          {/* Clean #F4F5F0 surface veil that completely clears gallery media before title */}
          <div
            data-title-veil
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[24] bg-[#F4F5F0] opacity-0 will-change-[opacity] motion-reduce:hidden"
          />

          {/* Scroll-linked masked editorial title bridge */}
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-8 text-center motion-reduce:hidden">
            <div
              data-cinematic-title
              className="w-full origin-center will-change-[transform,opacity]"
            >
              <CinematicTitleCopy id="studio-engine-heading" scrubbed />
            </div>
          </div>
        </div>
      </div>

      {/* Reduced-motion desktop fallback: crisp static bridge directly above Bento */}
      <div className="hidden bg-[#F4F5F0] px-8 pb-6 pt-12 text-center motion-reduce:lg:flex motion-reduce:lg:items-center motion-reduce:lg:justify-center">
        <CinematicTitleCopy revealed />
      </div>

      {/* ================================================================== */}
      {/* TABLET & MOBILE (< 1024px): Clean vertical layout + title reveal   */}
      {/* ================================================================== */}
      <div className="relative lg:hidden">
        <div className="relative px-4 pb-16 pt-2 sm:px-6 sm:pb-20 sm:pt-3 md:px-8">
          <div className="mx-auto grid max-w-[920px] grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
            <MatteGlassTextCard
              num="01"
              title="VIDEO PRODUCTION"
              description="Brand films, product videos, commercials and creative storytelling that bring brands to life."
              dataAttr="left"
              media={videoProductionMedia}
              slotKey="video_production_visual"
              className="order-1 min-h-[300px] md:order-2 md:min-h-[350px]"
            />

            <div
              ref={mobileGalleryTriggerRef}
              className="order-2 relative h-[420px] overflow-hidden rounded-[28px] sm:h-[460px] sm:rounded-[32px] md:order-1 md:col-span-2 md:h-[500px]"
            >
              <SpatialGalleryInterior
                mounted={nearMobileGallery && isDesktop === false}
                items={spatialItems}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pt-5 sm:px-7 sm:pt-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#24500B]/14 bg-[#F4F5F0]/86 px-3 py-1 font-display text-[0.72rem] font-semibold tracking-[0.18em] text-[#030903]/80 backdrop-blur-md">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-[#B7FF00] shadow-[0_0_8px_#B7FF00]"
                  />
                  02
                </span>
                <span
                  aria-hidden="true"
                  className="h-[2px] w-10 rounded-full bg-gradient-to-r from-[#B7FF00] to-[#24500B]/40"
                />
              </div>
            </div>

            <MatteGlassTextCard
              num="03"
              title="DIGITAL MARKETING"
              description="Strategic campaigns, audience targeting and performance-driven marketing that help businesses grow."
              dataAttr="right"
              media={digitalMarketingMedia}
              slotKey="digital_marketing_visual"
              className="order-3 min-h-[300px] md:min-h-[350px]"
            />
          </div>

          {/* Smooth transition from dark PrismFlow into permanent #F4F5F0 soft ash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-b from-transparent to-[#F4F5F0]"
          />
        </div>

        {/* Mobile/Tablet masked editorial bridge tightly connected to the Bento cards */}
        <div
          ref={mobileTitleRef}
          className="flex items-center justify-center bg-[#F4F5F0] px-5 pb-6 pt-8 text-center sm:px-8 sm:pb-8 sm:pt-10"
        >
          <CinematicTitleCopy revealed={mobileTitleShown} />
        </div>
      </div>
    </section>
  );
}

"use client";

import * as React from "react";
import { useRef } from "react";
import dynamic from "next/dynamic";
import {
  PRISM_COVER_EVENT,
  PSN_GSAP_EASE,
  PSN_SCRUB,
  scheduleIdleTask,
  useHydratedReducedMotion,
  useNearViewport,
} from "@/lib/motion";
import { prefetchModuleOnce } from "@/lib/webgl";

const loadSpatialGallery = () => import("@/components/spatial-gallery");

const SpatialGallery = dynamic(
  () => loadSpatialGallery().then((m) => m.SpatialGallery),
  { ssr: false },
);

// Pure GPU transform-based resting geometry matching the exact 33.5% × 76svh
// centered gallery card (32px circular corners) without expensive per-frame
// rounded `clip-path` mask regeneration.
const REST_SCALE_X = 0.335;
const REST_SCALE_Y = 0.76;
const REST_INSET_X = (1 - REST_SCALE_X) / 2; // 0.3325
const REST_INSET_Y = (1 - REST_SCALE_Y) / 2; // 0.12
const REST_INNER_ZOOM = 0.91;
const REST_RADIUS = 32;
const REST_WINDOW_TRANSFORM = `scale3d(${REST_SCALE_X}, ${REST_SCALE_Y}, 1)`;
const REST_COUNTER_TRANSFORM = `scale3d(${(REST_INNER_ZOOM / REST_SCALE_X).toFixed(4)}, ${(REST_INNER_ZOOM / REST_SCALE_Y).toFixed(4)}, 1)`;
const REST_WINDOW_RADIUS = `${(REST_RADIUS / REST_SCALE_X).toFixed(1)}px / ${(REST_RADIUS / REST_SCALE_Y).toFixed(1)}px`;

/**
 * Pure text-only frosted matte glass side card (stationary — never animated away).
 */
function MatteGlassTextCard({
  num,
  title,
  description,
  dataAttr,
  className = "",
}: {
  num: "01" | "03";
  title: string;
  description: string;
  dataAttr: "left" | "right";
  className?: string;
}) {
  return (
    <article
      data-side-card={dataAttr}
      className={`matte-glass-card relative flex flex-col justify-between overflow-hidden rounded-[28px] p-8 sm:rounded-[32px] sm:p-9 lg:p-10 xl:p-11 ${className}`}
    >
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
  className = "",
}: {
  desktopScaled?: boolean;
  mounted?: boolean;
  paused?: boolean;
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
 * Monumental editorial title lockup: "Creative Craft, Engineered to Perform."
 * Space Grotesk primary display + Playfair Display Italic #B7FF00 highlight on "Perform."
 */
function CinematicTitleCopy({
  id,
  className = "",
}: {
  id?: string;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={`max-w-[16ch] text-balance font-display text-[clamp(2.2rem,5.4vw,5.1rem)] font-semibold leading-[1.03] tracking-[-0.04em] text-[#030903] ${className}`}
    >
      Creative Craft,{" "}
      <span className="block sm:inline">Engineered to </span>
      <span
        data-perform-word
        className="inline-block pr-[0.06em] font-serif font-semibold italic tracking-[-0.02em] text-[#B7FF00] [text-shadow:0_1px_1px_rgb(20_45_11/0.46),0_3px_18px_rgb(20_45_11/0.16)]"
      >
        Perform.
      </span>
    </h2>
  );
}

export function WhatWeCreate() {
  const sectionRef = useRef<HTMLElement>(null);
  const desktopStageRef = useRef<HTMLDivElement>(null);
  const desktopGalleryTriggerRef = useRef<HTMLDivElement>(null);
  const mobileGalleryTriggerRef = useRef<HTMLDivElement>(null);
  const mobileTitleRef = useRef<HTMLDivElement>(null);
  // Mount only ONE SpatialGallery WebGL context AND gate it on the actual
  // gallery card element (below the fold at scrollY = 0 on desktop & mobile)
  // so zero offscreen textures or SpatialGallery JS load on initial page paint.
  const [isDesktop, setIsDesktop] = React.useState<boolean | null>(null);
  const [galleryPaused, setGalleryPaused] = React.useState(false);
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
    // the Hero LiquidGlassRing first pointer sweep); explicit scroll activates immediately.
    window.addEventListener("pointermove", activateIdle, { passive: true, once: true });
    window.addEventListener("touchstart", activateIdle, { passive: true, once: true });
    window.addEventListener("scroll", activateNow, { passive: true, once: true });
    window.addEventListener("wheel", activateNow, { passive: true, once: true });
    window.addEventListener("touchmove", activateNow, { passive: true, once: true });
    window.addEventListener("keydown", onKey, { passive: true });
    return () => {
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
    let mm: { revert: () => void } | null = null;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ default: gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        mm = gsap.matchMedia();

        // Desktop (>= 1024px) + motion enabled:
        // Single coordinated timeline (totalDuration = 2.10 across "+=210%" scroll,
        // so 1.0 timeline unit === 100svh of scroll — exact 1:1 sync with the rising cards!):
        // 1. (0.00 -> 0.84) Edge-to-edge fullscreen Spatial Gallery expansion over
        //    stationary side cards while dark PrismFlow dissolves into #F4F5F0.
        // 2. (0.84 -> 1.18) Spatial Gallery fades COMPLETELY out (opacity -> 0) behind
        //    solid #F4F5F0 veil — zero ghosted images remain (and WebGL loop pauses).
        // 3. (0.94 -> 1.38) "Creative Craft, Engineered to Perform." emerges centered
        //    and scales smoothly up (0.48 -> 1.0) on GPU transform/opacity only.
        // 4. (1.38 -> 1.98) Headline glides smoothly upward to its editorial crown
        //    directly above the 4 Motion Brew cards, holding stably to unpin at 2.10!
        (mm as ReturnType<typeof gsap.matchMedia>).add(
          "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
          () => {
            const stage = desktopStageRef.current;
            if (!stage) return;

            const q = gsap.utils.selector(stage);
            const centerWindow = q("[data-center-window]")[0];
            const galleryCounter = q("[data-gallery-counter]")[0];
            const galleryScale = q("[data-gallery-scale]")[0];
            const centerShadow = q("[data-center-shadow]")[0];
            const badgeTl = q("[data-badge-tl]")[0];
            const accentTr = q("[data-accent-tr]")[0];
            const ashTransition = q("[data-ash-transition]")[0];
            const titleVeil = q("[data-title-veil]")[0];
            const titleAura = q("[data-title-aura]")[0];
            const titleWrap = q("[data-cinematic-title]")[0];
            const performWord = q("[data-perform-word]")[0];
            if (!centerWindow || !galleryCounter || !galleryScale) return;

            // Pure GPU transform-based counter-scaled expansion:
            // Outer window scales smoothly (0.335, 0.76) -> (1, 1) while inner
            // counter-wrapper applies exact inverse scale * zoom (0.91 -> 1.0)
            // so SpatialGallery stays 100% undistorted with zero clip-path
            // mask re-rasterization on Chromium Viz.
            const expandState = { p: 0 };
            let lastAppliedP = -1;
            let stageW = stage.clientWidth;
            let stageH = stage.clientHeight;
            let lastPrismCovered = false;
            let lastGalleryPaused = false;

            const applyExpansion = () => {
              const p = expandState.p;
              if (Math.abs(p - lastAppliedP) < 0.0004) return;
              lastAppliedP = p;

              const sx = REST_SCALE_X + (1 - REST_SCALE_X) * p;
              const sy = REST_SCALE_Y + (1 - REST_SCALE_Y) * p;
              const zoom = REST_INNER_ZOOM + (1 - REST_INNER_ZOOM) * p;
              const invX = zoom / sx;
              const invY = zoom / sy;

              centerWindow.style.transform = `scale3d(${sx.toFixed(4)}, ${sy.toFixed(4)}, 1)`;
              galleryCounter.style.transform = `scale3d(${invX.toFixed(4)}, ${invY.toFixed(4)}, 1)`;

              if (p >= 0.992) {
                centerWindow.style.borderRadius = "0px";
              } else {
                const r = REST_RADIUS * (1 - p);
                centerWindow.style.borderRadius = `${(r / sx).toFixed(1)}px / ${(r / sy).toFixed(1)}px`;
              }
            };
            applyExpansion();

            gsap.set(galleryScale, {
              scale: 1,
              autoAlpha: 1,
              transformOrigin: "50% 50%",
              force3D: true,
            });
            if (centerShadow) {
              gsap.set(centerShadow, {
                opacity: 0.92,
                force3D: true,
              });
            }
            if (badgeTl) gsap.set(badgeTl, { x: 0, y: 0, opacity: 1, force3D: true });
            if (accentTr) gsap.set(accentTr, { x: 0, y: 0, opacity: 1, force3D: true });
            if (ashTransition) gsap.set(ashTransition, { opacity: 0 });
            if (titleVeil) gsap.set(titleVeil, { opacity: 0 });
            if (titleAura) gsap.set(titleAura, { opacity: 0, scale: 0.82, force3D: true });
            if (titleWrap) {
              gsap.set(titleWrap, {
                scale: 0.48,
                opacity: 0,
                y: 12,
                transformOrigin: "50% 50%",
                force3D: true,
              });
            }
            if (performWord) gsap.set(performWord, { opacity: 0.72, y: 4, force3D: true });

            const syncOcclusion = (timelineTime: number) => {
              // Pause PrismFlow once rendered ashTransition fully covers the viewport.
              const prismCovered = timelineTime >= 0.66;
              if (prismCovered !== lastPrismCovered) {
                lastPrismCovered = prismCovered;
                window.dispatchEvent(
                  new CustomEvent(PRISM_COVER_EVENT, {
                    detail: { covered: prismCovered },
                  }),
                );
              }
              // Pause SpatialGallery WebGL once autoAlpha/titleVeil hides it cleanly.
              const shouldPauseGallery = timelineTime >= 0.96;
              if (shouldPauseGallery !== lastGalleryPaused) {
                lastGalleryPaused = shouldPauseGallery;
                setGalleryPaused(shouldPauseGallery);
              }
            };

            const tl = gsap.timeline({
              onUpdate: () => syncOcclusion(tl.time()),
              onReverseComplete: () => syncOcclusion(0),
              onComplete: () => syncOcclusion(1.75),
              scrollTrigger: {
                trigger: stage,
                start: "top top",
                end: "+=175%",
                pin: true,
                scrub: PSN_SCRUB.stage,
                anticipatePin: 1,
                invalidateOnRefresh: true,
                onRefreshInit: () => {
                  stageW = stage.clientWidth;
                  stageH = stage.clientHeight;
                },
                onLeaveBack: () => syncOcclusion(0),
                onLeave: () => syncOcclusion(1.75),
              },
            });

            // --- BEAT 1 (0.00 -> 0.68): Pure GPU transform fullscreen expansion ---
            tl.to(
              expandState,
              {
                p: 1,
                ease: "none",
                duration: 0.68,
                onUpdate: applyExpansion,
              },
              0,
            );

            // Fade depth shadow purely via GPU opacity (never scale a large
            // blurred box-shadow across the viewport during scrub).
            if (centerShadow) {
              tl.to(
                centerShadow,
                {
                  opacity: 0,
                  ease: "none",
                  duration: 0.36,
                },
                0,
              );
            }

            if (badgeTl) {
              tl.to(
                badgeTl,
                {
                  x: () => -(stageW * REST_INSET_X),
                  y: () => -(stageH * REST_INSET_Y),
                  ease: "none",
                  duration: 0.68,
                },
                0,
              );
            }
            if (accentTr) {
              tl.to(
                accentTr,
                {
                  x: () => stageW * REST_INSET_X,
                  y: () => -(stageH * REST_INSET_Y),
                  ease: "none",
                  duration: 0.68,
                },
                0,
              );
            }

            if (ashTransition) {
              tl.to(
                ashTransition,
                {
                  opacity: 1,
                  ease: "none",
                  duration: 0.54,
                },
                0.12,
              );
            }

            // --- BEAT 2 (0.68 -> 0.96): Complete Spatial Gallery disappearance ---
            if (badgeTl) {
              tl.to(badgeTl, { opacity: 0, ease: PSN_GSAP_EASE.settle, duration: 0.16 }, 0.68);
            }
            if (accentTr) {
              tl.to(accentTr, { opacity: 0, ease: PSN_GSAP_EASE.settle, duration: 0.16 }, 0.68);
            }

            tl.to(
              galleryScale,
              {
                scale: 1.1,
                autoAlpha: 0,
                ease: PSN_GSAP_EASE.inOut,
                duration: 0.28,
              },
              0.68,
            );

            if (titleVeil) {
              tl.to(
                titleVeil,
                {
                  opacity: 1,
                  ease: PSN_GSAP_EASE.inOut,
                  duration: 0.26,
                },
                0.7,
              );
            }

            if (titleAura) {
              tl.to(
                titleAura,
                {
                  opacity: 1,
                  scale: 1,
                  ease: PSN_GSAP_EASE.settle,
                  duration: 0.36,
                },
                0.78,
              );
            }

            // --- BEAT 3 (0.78 -> 1.18): Pure GPU-composited headline reveal & scale ---
            if (titleWrap) {
              tl.to(
                titleWrap,
                {
                  opacity: 1,
                  y: 0,
                  ease: PSN_GSAP_EASE.settle,
                  duration: 0.24,
                },
                0.78,
              ).to(
                titleWrap,
                {
                  scale: 1,
                  ease: PSN_GSAP_EASE.out,
                  duration: 0.4,
                },
                0.78,
              );
            }

            if (performWord) {
              tl.to(
                performWord,
                {
                  opacity: 1,
                  y: 0,
                  ease: PSN_GSAP_EASE.settle,
                  duration: 0.26,
                },
                0.86,
              );
            }

            // --- BEAT 4 (1.18 -> 1.66): Headline glides smoothly to editorial crown ---
            if (titleWrap) {
              tl.to(
                titleWrap,
                {
                  y: () => -(stageH * 0.325),
                  scale: 0.74,
                  ease: PSN_GSAP_EASE.inOut,
                  duration: 0.48,
                },
                1.18,
              );
            }

            if (titleAura) {
              tl.to(
                titleAura,
                {
                  opacity: 0,
                  ease: PSN_GSAP_EASE.settle,
                  duration: 0.36,
                },
                1.26,
              );
            }

            // Keep total timeline duration locked to 1.75 (matching end: "+=175%")
            tl.to({}, { duration: 0.09 }, 1.66);
          },
        );

        ScrollTrigger.refresh();
      },
    );

    return () => {
      cancelled = true;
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

        {/* Stationary Wide Side Matte-Glass Cards (z-10 — never slide, scale, or fade) */}
        <div className="pointer-events-none absolute inset-0 z-10 flex w-full items-center justify-between px-6 xl:px-8">
          <div className="pointer-events-auto w-[30.5%]">
            <MatteGlassTextCard
              num="01"
              title="VIDEO PRODUCTION"
              description="Brand films, product videos, commercials and creative storytelling that bring brands to life."
              dataAttr="left"
              className="h-[62svh] min-h-[450px] max-h-[580px] w-full"
            />
          </div>
          <div className="pointer-events-auto w-[30.5%]">
            <MatteGlassTextCard
              num="03"
              title="DIGITAL MARKETING"
              description="Strategic campaigns, audience targeting and performance-driven marketing that help businesses grow."
              dataAttr="right"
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

        {/* True Edge-to-Edge Fullscreen Spatial Gallery Shell (z-20, pure GPU transform window) */}
        <div
          data-center-card
          className="pointer-events-none relative z-20 h-screen w-full supports-[height:100svh]:h-[100svh]"
        >
          <div
            data-center-window
            className="relative h-full w-full origin-center overflow-hidden will-change-transform"
            style={{
              transform: REST_WINDOW_TRANSFORM,
              borderRadius: REST_WINDOW_RADIUS,
            }}
          >
            <div
              data-gallery-counter
              className="h-full w-full origin-center will-change-transform"
              style={{ transform: REST_COUNTER_TRANSFORM }}
            >
              <SpatialGalleryInterior
                desktopScaled
                mounted={nearDesktopGallery && isDesktop === true}
                paused={galleryPaused}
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

          {/* Whisper-subtle botanical lime atmospheric light bloom behind centered title */}
          <div
            data-title-aura
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[25] opacity-0 motion-reduce:hidden"
            style={{
              background:
                "radial-gradient(48% 38% at 50% 50%, rgb(213 255 105 / 0.14) 0%, rgb(234 237 229 / 0.35) 48%, transparent 76%)",
            }}
          />

          {/* Cinematic scroll-driven title centered precisely in the viewport */}
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-8 text-center motion-reduce:hidden">
            <div
              data-cinematic-title
              className="origin-center opacity-0 will-change-[transform,opacity]"
            >
              <CinematicTitleCopy id="studio-engine-heading" />
            </div>
          </div>
        </div>
      </div>

      {/* Reduced-motion desktop fallback: clean static title seamlessly above Bento */}
      <div className="hidden bg-[#F4F5F0] px-8 pb-8 pt-20 text-center motion-reduce:lg:flex motion-reduce:lg:items-center motion-reduce:lg:justify-center">
        <CinematicTitleCopy />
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
              className="order-1 min-h-[300px] md:order-2 md:min-h-[350px]"
            />

            <div
              ref={mobileGalleryTriggerRef}
              className="order-2 relative h-[420px] overflow-hidden rounded-[28px] sm:h-[460px] sm:rounded-[32px] md:order-1 md:col-span-2 md:h-[500px]"
            >
              <SpatialGalleryInterior mounted={nearMobileGallery && isDesktop === false} />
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
              className="order-3 min-h-[300px] md:min-h-[350px]"
            />
          </div>

          {/* Smooth transition from dark PrismFlow into permanent #F4F5F0 soft ash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-b from-transparent to-[#F4F5F0]"
          />
        </div>

        {/* Mobile/Tablet cinematic title handoff right before the Bento cards
            (pure GPU CSS reveal — zero mobile ScrollTrigger per-frame overhead) */}
        <div className="flex items-center justify-center bg-[#F4F5F0] px-6 pb-8 pt-12 text-center sm:pb-10 sm:pt-16">
          <div
            ref={mobileTitleRef}
            className={`origin-center transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[transform,opacity] motion-reduce:transition-none ${
              mobileTitleShown
                ? "translate-y-0 scale-100 opacity-100"
                : "translate-y-5 scale-[0.88] opacity-0"
            }`}
          >
            <CinematicTitleCopy />
          </div>
        </div>
      </div>
    </section>
  );
}

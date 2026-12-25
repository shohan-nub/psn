"use client";

import * as React from "react";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import {
  useHydratedReducedMotion,
  useNearViewport,
} from "@/lib/motion";
import { isFastScrolling, isScrolling } from "@/lib/webgl";

const DEFAULT_VIDEO_SRC = "/videos/uivitali_pindown_16x9.mp4";
const VIDEO_ASPECT = 16 / 9;

type BreakpointMode = "desktop" | "tablet" | "mobile";

function subscribeBreakpoint(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mqDesktop = window.matchMedia("(min-width: 1024px)");
  const mqTablet = window.matchMedia("(min-width: 768px)");
  mqDesktop.addEventListener("change", onChange);
  mqTablet.addEventListener("change", onChange);
  return () => {
    mqDesktop.removeEventListener("change", onChange);
    mqTablet.removeEventListener("change", onChange);
  };
}

function getBreakpointSnapshot(): BreakpointMode {
  if (typeof window === "undefined") return "desktop";
  if (window.innerWidth >= 1024) return "desktop";
  if (window.innerWidth >= 768) return "tablet";
  return "mobile";
}

function getBreakpointServerSnapshot(): BreakpointMode {
  return "desktop";
}

function useBreakpointMode(): BreakpointMode {
  return React.useSyncExternalStore(
    subscribeBreakpoint,
    getBreakpointSnapshot,
    getBreakpointServerSnapshot,
  );
}

const emptySubscribe = () => () => {};
function useIsHydrated(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

interface RestingGeometry {
  initW: number;
  initH: number;
  initTop: number;
  restRadius: number;
}

/**
 * Computes the exact resting outer panel dimensions and corner radius matching
 * `PortfolioShowcaseGrid`'s `[data-work-panel]` immediately above this section.
 */
function computeRestingGeometry(
  stageW: number,
  stageH: number,
  mode: BreakpointMode,
): RestingGeometry {
  const safeW = Math.max(320, stageW);
  const safeH = Math.max(320, stageH);

  if (mode === "desktop") {
    // Exact mirror of PortfolioShowcaseGrid desktop panel:
    // stage: max-w-[1460px] lg:px-10 (40px) xl:px-14 (56px) py-4 (16px each)
    // panel: w-full h-full max-h-[880px] lg:rounded-[46px]
    const padX = safeW >= 1280 ? 56 : 40;
    const initW = Math.min(safeW, Math.max(320, Math.min(safeW, 1460) - padX * 2));
    const initH = Math.min(safeH, Math.max(240, Math.min(880, safeH - 32)));
    return {
      initW,
      initH,
      initTop: Math.max(0, (safeH - initH) / 2),
      restRadius: 46,
    };
  }

  if (mode === "tablet") {
    // Exact mirror of PortfolioShowcaseGrid tablet panel:
    // stage: max-w-[1024px] px-6 (24px each) py-5 (20px each)
    // panel: w-full h-full max-h-[840px] rounded-[36px]
    const padX = 24;
    const initW = Math.min(safeW, Math.max(320, Math.min(safeW, 1024) - padX * 2));
    const initH = Math.min(safeH, Math.max(240, Math.min(840, safeH - 40)));
    return {
      initW,
      initH,
      initTop: Math.max(0, (safeH - initH) / 2),
      restRadius: 36,
    };
  }

  // Exact mirror of PortfolioShowcaseGrid mobile panel width, margins & radius:
  // wrapper: max-w-[480px] px-4 (16px each) sm:px-6 (24px each)
  // panel: rounded-[32px] sm:rounded-[36px] with clean 16:9 resting landscape height
  const padX = safeW >= 640 ? 24 : 16;
  const initW = Math.min(safeW, Math.max(280, Math.min(safeW, 480) - padX * 2));
  const initH = Math.min(safeH - 48, initW / VIDEO_ASPECT);
  const initTop = Math.round(Math.max(16, (safeH - initH) * 0.28));
  return {
    initW,
    initH,
    initTop,
    restRadius: safeW >= 640 ? 36 : 32,
  };
}

/**
 * Applies GPU-composited `clip-path: inset(...)` framing plus a uniform,
 * edge-covering `scale3d` transform on the inner `<video>` wrapper.
 *
 * - Desktop & Tablet: Preserves exact Showcase panel dimensions at `p = 0` and
 *   expands smoothly to `100vw × 100svh` with a gentle `1.03x` cinematic push-in.
 * - Mobile: Preserves exact Showcase mobile panel width/margins/radius (`16:9`
 *   landscape) at `p = 0` and expands smoothly in all four directions to cover
 *   the complete `100vw × 100dvh` portrait viewport (`0px` corners/margins) with
 *   an intrinsically 16:9-proportioned centered video wrapper so there is zero
 *   stretching, zero distortion, and zero empty bands at any progress frame.
 */
function applyPinnedFrameStyles(
  p: number,
  stageW: number,
  stageH: number,
  mode: BreakpointMode,
  geom: RestingGeometry,
  winEl: HTMLDivElement,
  mediaEl: HTMLDivElement,
  shadowEl: HTMLDivElement | null,
  syncStaticLayout = true,
) {
  const safeW = Math.max(320, stageW);
  const safeH = Math.max(320, stageH);
  const clampedP = Math.max(0, Math.min(1, p));
  const radius = clampedP >= 0.995 ? 0 : geom.restRadius * (1 - clampedP);

  if (mode === "mobile") {
    const initInsetX = Math.max(0, (safeW - geom.initW) / 2);
    const initBottom = Math.max(0, safeH - geom.initTop - geom.initH);

    const insetX = initInsetX * (1 - clampedP);
    const insetTop = geom.initTop * (1 - clampedP);
    const insetBottom = initBottom * (1 - clampedP);
    const curW = Math.max(1, safeW - insetX * 2);
    const curH = Math.max(1, safeH - insetTop - insetBottom);
    const curCenterY = insetTop + curH / 2;
    const offsetY = curCenterY - safeH / 2;

    // Size the inner media wrapper to exact 16:9 covering the full `100dvh`
    // viewport so uniform scaling smoothly transitions from full uncropped
    // 16:9 landscape at `p = 0` to full `100vw × 100dvh` object-cover at `p = 1`.
    const stageAR = safeW / safeH;
    const vidW = stageAR >= VIDEO_ASPECT ? safeW : safeH * VIDEO_ASPECT;
    const vidH = stageAR >= VIDEO_ASPECT ? safeW / VIDEO_ASPECT : safeH;

    const minCoverScale = Math.max(curW / vidW, curH / vidH);
    const mediaScale =
      clampedP >= 0.995 ? 1 : Math.min(1, minCoverScale + 0.004);

    const clipValue =
      clampedP >= 0.995
        ? "inset(0px round 0px)"
        : `inset(${insetTop.toFixed(2)}px ${insetX.toFixed(2)}px ${insetBottom.toFixed(2)}px ${insetX.toFixed(2)}px round ${radius.toFixed(2)}px)`;

    winEl.style.clipPath = clipValue;
    winEl.style.setProperty("-webkit-clip-path", clipValue);

    if (syncStaticLayout) {
      mediaEl.style.position = "absolute";
      mediaEl.style.left = "50%";
      mediaEl.style.top = "50%";
      mediaEl.style.width = `${vidW.toFixed(2)}px`;
      mediaEl.style.height = `${vidH.toFixed(2)}px`;
    }
    mediaEl.style.transform = `translate3d(-50%, calc(-50% + ${offsetY.toFixed(2)}px), 0) scale3d(${mediaScale.toFixed(5)}, ${mediaScale.toFixed(5)}, 1)`;

    winEl.dataset.visibleWidth = curW.toFixed(1);
    winEl.dataset.visibleHeight = curH.toFixed(1);
    winEl.dataset.visibleRadius = radius.toFixed(1);
    winEl.dataset.expandProgress = clampedP.toFixed(4);

    if (shadowEl) {
      if (syncStaticLayout) {
        shadowEl.style.margin = "0";
        shadowEl.style.left = `${Math.round(initInsetX) + 1}px`;
        shadowEl.style.top = `${Math.round(geom.initTop) + 1}px`;
        shadowEl.style.width = `${Math.max(0, Math.round(geom.initW) - 2)}px`;
        shadowEl.style.height = `${Math.max(0, Math.round(geom.initH) - 2)}px`;
        shadowEl.style.borderRadius = `${geom.restRadius}px`;
      }
      const shadowAlpha = Math.max(0, 1 - clampedP * 2.6);
      shadowEl.style.opacity = shadowAlpha.toFixed(3);
    }
    return;
  }

  // Desktop & Tablet (unchanged behavior; layout styles only synced on init/refresh):
  if (syncStaticLayout) {
    mediaEl.style.position = "";
    mediaEl.style.left = "";
    mediaEl.style.top = "";
    mediaEl.style.width = "";
    mediaEl.style.height = "";
  }

  const curW = geom.initW + (safeW - geom.initW) * clampedP;
  const curH = geom.initH + (safeH - geom.initH) * clampedP;
  const insetX = Math.max(0, (safeW - curW) / 2);
  const insetY = Math.max(0, (safeH - curH) / 2);

  // Uniform GPU scale that guarantees 100% edge-to-edge video coverage at
  // every intermediate progress frame while delivering a gentle cinematic
  // dolly-in (to 1.03x) as the framed panel expands into full 100vw x 100vh.
  const restScale = Math.min(
    1,
    Math.max(geom.initW / safeW, geom.initH / safeH) + 0.004,
  );
  const targetScale = 1.03;
  const minCoverScale = Math.max(curW / safeW, curH / safeH) + 0.004;
  const mediaScale = Math.max(
    minCoverScale,
    restScale + (targetScale - restScale) * clampedP,
  );

  const clipValue =
    clampedP >= 0.995
      ? "inset(0px round 0px)"
      : `inset(${insetY.toFixed(2)}px ${insetX.toFixed(2)}px round ${radius.toFixed(2)}px)`;

  winEl.style.clipPath = clipValue;
  winEl.style.setProperty("-webkit-clip-path", clipValue);
  mediaEl.style.transform = `scale3d(${mediaScale.toFixed(5)}, ${mediaScale.toFixed(5)}, 1)`;

  winEl.dataset.visibleWidth = curW.toFixed(1);
  winEl.dataset.visibleHeight = curH.toFixed(1);
  winEl.dataset.visibleRadius = radius.toFixed(1);
  winEl.dataset.expandProgress = clampedP.toFixed(4);

  if (shadowEl) {
    if (syncStaticLayout) {
      // Kept 2px inside the resting panel box so the shadow halo never peeks
      // through anti-aliased corner pixels while fading smoothly during expansion.
      shadowEl.style.margin = "";
      shadowEl.style.left = "";
      shadowEl.style.top = "";
      shadowEl.style.width = `${Math.max(0, Math.round(geom.initW) - 2)}px`;
      shadowEl.style.height = `${Math.max(0, Math.round(geom.initH) - 2)}px`;
      shadowEl.style.borderRadius = `${geom.restRadius}px`;
    }
    const shadowAlpha = Math.max(0, 1 - clampedP * 2.6);
    shadowEl.style.opacity = shadowAlpha.toFixed(3);
  }
}

/**
 * Cinematic scroll-driven landscape video section immediately following
 * Portfolio Showcase.
 *
 * - Initial state matches Portfolio Showcase's exact outer width, height,
 *   centered alignment, horizontal margins, corner radius, and `#F4F5F0`
 *   canvas with an edge-to-edge `object-cover` video and zero empty bands.
 * - Desktop & Tablet: GSAP ScrollTrigger pins the stage and smoothly expands
 *   the video frame via GPU-composited `clip-path: inset(...)` + uniform
 *   `scale3d` cinematic zoom from the framed panel to full `100vw × 100svh`
 *   (`0px` corner radius, zero margins), releasing cleanly on scroll.
 * - Mobile: GSAP ScrollTrigger pins a dynamic-viewport `100vw × 100dvh` stage
 *   and expands smoothly from the Showcase-matched landscape card (`32px`/`36px`
 *   corners) into a true full-viewport `100vw × 100dvh` edge-to-edge cover
 *   experience (`0px` corners/margins) centered on the subject.
 * - Reduced Motion: Calm static framed panel matching Portfolio Showcase.
 */
export interface CinematicVideoSectionProps {
  mainMedia?: ResolvedSlotMedia | null;
  posterMedia?: ResolvedSlotMedia | null;
}

export function CinematicVideoSection({
  mainMedia = null,
  posterMedia = null,
}: CinematicVideoSectionProps = {}) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const windowRef = React.useRef<HTMLDivElement>(null);
  const mediaRef = React.useRef<HTMLDivElement>(null);
  const shadowRef = React.useRef<HTMLDivElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const hydrated = useIsHydrated();
  const mode = useBreakpointMode();
  const still = useHydratedReducedMotion();
  const nearViewport = useNearViewport(sectionRef, "1100px 0px");

  // Keep the lightweight stage container in its stable pinned geometry from
  // initial hydration (eliminates mid-scroll class/height reflow when entering
  // `nearViewport`), while `<video src>` & `poster` remain strictly lazy until
  // `nearViewport` is reached.
  const isPinnedLayout = hydrated && !still;
  const activeMainFailed =
    mainMedia !== null && failedSrc === mainMedia.src;
  const isImageOverride =
    mainMedia !== null && mainMedia.kind === "image" && !activeMainFailed;
  const effectiveVideoSrc =
    mainMedia && mainMedia.kind === "video" && !activeMainFailed
      ? mainMedia.src
      : DEFAULT_VIDEO_SRC;
  const effectivePosterSrc =
    posterMedia?.src ?? mainMedia?.poster ?? undefined;

  // Synchronously apply resting GPU clip-path on mount/resize so there is
  // never a 1-frame fullscreen flash before the lazy GSAP bundle resolves.
  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    const winEl = windowRef.current;
    const mediaEl = mediaRef.current;
    const shadowEl = shadowRef.current;
    if (!stage || !winEl || !mediaEl) return;

    if (!isPinnedLayout) {
      winEl.style.clipPath = "";
      winEl.style.removeProperty("-webkit-clip-path");
      winEl.style.transform = "";
      winEl.style.borderRadius = "";
      mediaEl.style.position = "";
      mediaEl.style.left = "";
      mediaEl.style.top = "";
      mediaEl.style.width = "";
      mediaEl.style.height = "";
      mediaEl.style.transform = "";
      delete winEl.dataset.visibleWidth;
      delete winEl.dataset.visibleHeight;
      delete winEl.dataset.visibleRadius;
      delete winEl.dataset.expandProgress;
      if (shadowEl) {
        shadowEl.style.opacity = "";
        shadowEl.style.margin = "";
        shadowEl.style.left = "";
        shadowEl.style.top = "";
        shadowEl.style.width = "";
        shadowEl.style.height = "";
      }
      return;
    }

    const geom = computeRestingGeometry(
      stage.clientWidth,
      stage.clientHeight,
      mode,
    );
    applyPinnedFrameStyles(
      0,
      stage.clientWidth,
      stage.clientHeight,
      mode,
      geom,
      winEl,
      mediaEl,
      shadowEl,
    );
  }, [isPinnedLayout, mode]);

  // Continuous muted autoplay when in/near the viewport without ever resetting
  // `currentTime` when the user scrolls back and forth.
  React.useEffect(() => {
    if (!nearViewport) return;
    const video = videoRef.current;
    const section = sectionRef.current;
    if (!video || !section) return;

    video.muted = true;
    video.defaultMuted = true;

    let inRange = false;

    const tryPlay = () => {
      if (!inRange) return;
      if (video.paused) {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            // Silently ignore autoplay blocks (e.g. battery-saver policies).
          });
        }
      }
    };

    const onCanPlay = () => tryPlay();
    video.addEventListener("loadedmetadata", onCanPlay);
    video.addEventListener("canplay", onCanPlay);

    if (typeof IntersectionObserver === "undefined") {
      inRange = true;
      tryPlay();
      return () => {
        video.removeEventListener("loadedmetadata", onCanPlay);
        video.removeEventListener("canplay", onCanPlay);
      };
    }

    const io = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        inRange = intersecting;
        if (intersecting) {
          tryPlay();
        } else if (!video.paused) {
          // Pausing far offscreen preserves exact `currentTime` while freeing
          // decode bandwidth for above-the-fold sections.
          video.pause();
        }
      },
      { rootMargin: "320px 0px", threshold: 0.01 },
    );

    io.observe(section);

    return () => {
      io.disconnect();
      video.removeEventListener("loadedmetadata", onCanPlay);
      video.removeEventListener("canplay", onCanPlay);
    };
  }, [nearViewport, effectiveVideoSrc, isImageOverride]);

  // Pre-arm ScrollTrigger pin-spacer during a calm post-Hero idle slice
  // (or immediately once `nearViewport` fires if the user jumps straight down)
  // while `<video src>` & `poster` stay strictly lazy on `nearViewport`.
  const [idlePinReady, setIdlePinReady] = React.useState(false);
  const pinArmed = idlePinReady || nearViewport;
  React.useEffect(() => {
    if (pinArmed || still) return;
    const timer = window.setTimeout(() => {
      React.startTransition(() => {
        setIdlePinReady(true);
      });
    }, 1650);
    return () => window.clearTimeout(timer);
  }, [pinArmed, still]);

  // GSAP ScrollTrigger GPU-composited scroll expansion.
  React.useEffect(() => {
    if (!hydrated || !pinArmed || still) return;

    let cancelled = false;
    let cancelPinIdle: (() => void) | null = null;
    let ctx: { revert: () => void } | null = null;
    let bodyResizeObserver: ResizeObserver | null = null;
    let refreshTimer = 0;

    void import("@/lib/gsap-sync").then(
      ({ ensureGsapScrollTrigger, scheduleIdlePinSetup }) => {
        if (cancelled) return;
        const { gsap, ScrollTrigger } = ensureGsapScrollTrigger();

        cancelPinIdle = scheduleIdlePinSetup(() => {
          cancelPinIdle = null;
          if (cancelled) return;
          const stage = stageRef.current;
          const winEl = windowRef.current;
          const mediaEl = mediaRef.current;
          const shadowEl = shadowRef.current;
          if (!stage || !winEl || !mediaEl) return;

          ctx = gsap.context(() => {
        // Cache stage dimensions on init/refresh — zero DOM layout reads during
        // 60/90/120/144Hz scroll scrubbing!
        let stageW = stage.clientWidth;
        let stageH = stage.clientHeight;
        let geom = computeRestingGeometry(stageW, stageH, mode);
        const state = { p: 0 };
        let lastApplied = -1;

        const syncStageDimensions = () => {
          stageW = stage.clientWidth;
          stageH = stage.clientHeight;
          geom = computeRestingGeometry(stageW, stageH, mode);
        };

        const applyExpansion = (force = false) => {
          const p = state.p;
          if (!force && Math.abs(p - lastApplied) < 0.0003) return;
          lastApplied = p;
          applyPinnedFrameStyles(
            p,
            stageW,
            stageH,
            mode,
            geom,
            winEl,
            mediaEl,
            shadowEl,
            force,
          );
        };

        applyExpansion(true);

        const endDistance =
          mode === "desktop"
            ? "+=145%"
            : mode === "tablet"
              ? "+=110%"
              : "+=115%";
        const scrubDuration = mode === "mobile" ? 0.36 : 0.42;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: endDistance,
            pin: true,
            pinSpacing: true,
            scrub: scrubDuration,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            refreshPriority: -1,
            onRefreshInit: syncStageDimensions,
            onRefresh: () => {
              syncStageDimensions();
              applyExpansion(true);
            },
          },
        });

        // Smooth cinematic expansion (0.00 -> 1.16) followed by a poised
        // full-viewport cinema dwell (1.16 -> 1.45) before natural unpin.
        tl.to(
          state,
          {
            p: 1,
            duration: 1.16,
            ease: "power2.inOut",
            onUpdate: () => applyExpansion(false),
          },
          0,
        ).to({}, { duration: 0.29 }, 1.16);
      }, sectionRef);

      // Automatically resync ScrollTrigger offsets if dynamically hydrated
      // sections above change document height — using ResizeObserver's
      // already-computed `contentRect.height` (zero `scrollHeight` forced
      // reflow!) and deferring `ScrollTrigger.refresh(true)` until scrolling
      // settles so pin-spacers are NEVER torn down mid-scroll.
      let prevBodyHeight = -1;
      const scheduleSafeRefresh = () => {
        if (cancelled) return;
        if (refreshTimer) window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => {
          refreshTimer = 0;
          if (cancelled) return;
          if (isScrolling() || isFastScrolling()) {
            scheduleSafeRefresh();
            return;
          }
          ScrollTrigger.refresh(true);
        }, 180);
      };

      if (typeof ResizeObserver !== "undefined") {
        bodyResizeObserver = new ResizeObserver((entries) => {
          const nextHeight = entries[0]?.contentRect.height ?? 0;
          if (nextHeight <= 0) return;
          if (prevBodyHeight < 0) {
            prevBodyHeight = nextHeight;
            return;
          }
          if (Math.abs(nextHeight - prevBodyHeight) < 8) return;
          prevBodyHeight = nextHeight;
          scheduleSafeRefresh();
        });
        bodyResizeObserver.observe(document.body);
      }
      }, 30);
    });

    return () => {
      cancelled = true;
      cancelPinIdle?.();
      if (refreshTimer) window.clearTimeout(refreshTimer);
      bodyResizeObserver?.disconnect();
      ctx?.revert();
    };
  }, [hydrated, pinArmed, mode, still]);

  const stageClassName = !isPinnedLayout
    ? "mx-auto flex w-full max-w-[480px] items-center justify-center px-4 sm:px-6 md:max-w-[1024px] lg:max-w-[1460px] lg:px-10 xl:px-14"
    : mode === "mobile"
      ? "relative flex h-screen w-full items-center justify-center overflow-hidden bg-[#F4F5F0] supports-[height:100dvh]:h-[100dvh]"
      : "relative flex h-screen w-full items-center justify-center overflow-hidden bg-[#F4F5F0] supports-[height:100svh]:h-[100svh]";

  return (
    <section
      id="showcase-film"
      ref={sectionRef}
      aria-label="Studio showcase film"
      data-cinematic-video-section
      className={`relative w-full overflow-x-clip bg-[#F4F5F0] ${
        isPinnedLayout ? "py-0" : "pb-20 pt-0 sm:pb-24 lg:pb-28"
      }`}
    >
      <div
        ref={stageRef}
        data-cinematic-video-stage={isPinnedLayout ? mode : "reduced"}
        className={stageClassName}
      >
        {/* Stationary GPU-opacity shadow halo matching Portfolio Showcase depth */}
        {isPinnedLayout && (
          <div
            ref={shadowRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 m-auto bg-transparent shadow-[0_32px_72px_-36px_rgba(3,9,3,0.42),0_12px_28px_-16px_rgba(3,9,3,0.2)] will-change-[opacity]"
          />
        )}

        {/* GPU-composited expanding viewport frame (exact Portfolio Showcase match at p=0) */}
        <div
          ref={windowRef}
          data-cinematic-video-window
          className={
            isPinnedLayout
              ? "relative z-10 h-full w-full overflow-hidden bg-transparent [transform:translateZ(0)] will-change-[clip-path]"
              : "relative z-10 aspect-video w-full origin-center overflow-hidden rounded-[32px] bg-transparent shadow-[0_26px_56px_-30px_rgba(3,9,3,0.34)] sm:rounded-[36px] md:aspect-auto md:h-[min(840px,calc(100svh-40px))] lg:h-[min(880px,calc(100svh-32px))] lg:rounded-[46px]"
          }
        >
          {/* Uniform aspect-preserving zoom wrapper guaranteeing 100% edge-to-edge cover */}
          <div
            ref={mediaRef}
            data-cinematic-video-media
            className="h-full w-full origin-center will-change-transform"
          >
            {isImageOverride && mainMedia ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mainMedia.src}
                alt="PSN Studio landscape showcase visual"
                loading="lazy"
                decoding="async"
                data-cms-slot="cinematic_video.main_video"
                data-cms-kind="image"
                onError={() => setFailedSrc(mainMedia.src)}
                className="block h-full w-full object-cover object-center"
              />
            ) : (
              <video
                ref={videoRef}
                src={nearViewport ? effectiveVideoSrc : undefined}
                poster={nearViewport ? effectivePosterSrc : undefined}
                autoPlay={nearViewport}
                muted
                loop
                playsInline
                preload={nearViewport ? "metadata" : "none"}
                aria-label="PSN Studio landscape showcase video"
                data-cms-slot="cinematic_video.main_video"
                data-cms-kind="video"
                onError={() => {
                  if (mainMedia?.src) setFailedSrc(mainMedia.src);
                }}
                className="block h-full w-full object-cover object-center"
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

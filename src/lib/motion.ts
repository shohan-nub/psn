/**
 * Centralized motion system for PSN Studio.
 * Keeps acceleration, deceleration, springs, and durations intentional and
 * cohesive across GSAP timelines, Motion components, and CSS transitions.
 */

export const PSN_EASE = [0.22, 1, 0.36, 1] as const;

export const PSN_GSAP_EASE = {
  /** Crisp, poised arrival for typography, nav, and UI chrome. */
  out: "power3.out",
  /** Smooth symmetric curve for scroll-linked glides and crossfades. */
  inOut: "power2.inOut",
  /** Natural ease for interactive hover/settle responses. */
  settle: "power2.out",
} as const;

export const PSN_DURATION = {
  fast: 0.28,
  base: 0.55,
  entrance: 0.65,
  card: 0.62,
  slow: 0.8,
} as const;

export const PSN_SCRUB = {
  /** Tight, responsive scrub for pinned fullscreen transitions. */
  stage: 0.36,
  /** Effortless parallax glide matching PortfolioShowcase's motion standard. */
  parallax: 0.5,
  /** Balanced scroll-linked reveal scrub on tablet/mobile. */
  reveal: 0.35,
} as const;

export const PSN_SPRING = {
  /** Tactile micro-feedback (keycaps, pills, buttons). */
  snappy: { type: "spring" as const, stiffness: 460, damping: 38 },
  /** Calm, restrained physical lean for subtle surfaces. */
  tilt: { stiffness: 120, damping: 24, mass: 0.8 },
} as const;

/** Window event emitted only on state transitions when opaque ash covers PrismFlow. */
export const PRISM_COVER_EVENT = "psn:prism-cover";

/** Window event emitted only on state transitions when WhatWeCreate veils SpatialGallery. */
export const SPATIAL_PAUSE_EVENT = "psn:spatial-pause";

import * as React from "react";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return typeof window !== "undefined" && window.matchMedia(REDUCED_QUERY).matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

/**
 * Hydration-safe prefers-reduced-motion hook using useSyncExternalStore
 * (zero cascading renders, zero SSR/client mismatch).
 */
export function useHydratedReducedMotion(): boolean {
  return React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

/**
 * Latches `true` once `targetRef` comes within `rootMargin` of the viewport so
 * heavy below-the-fold WebGL/chunked sections initialize just before arrival
 * without repeatedly mounting/unmounting when scrolling back and forth.
 */
export function useNearViewport(
  targetRef: React.RefObject<Element | null>,
  rootMargin = "400px 0px",
): boolean {
  const [near, setNear] = React.useState(false);

  React.useEffect(() => {
    if (near) return;
    const el = targetRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          React.startTransition(() => {
            setNear(true);
          });
          io.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 },
    );

    io.observe(el);
    return () => io.disconnect();
  }, [near, rootMargin, targetRef]);

  return near;
}

/**
 * Schedules a non-urgent setup task via `requestIdleCallback` with a safe
 * `setTimeout` fallback, returning a cancel function for effect cleanup.
 */
export function scheduleIdleTask(
  fn: () => void,
  timeoutMs = 200,
): () => void {
  if (typeof window === "undefined") return () => {};
  const win = window as Window & {
    requestIdleCallback?: (
      cb: () => void,
      opts?: { timeout: number },
    ) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === "function") {
    const id = win.requestIdleCallback(fn, { timeout: timeoutMs });
    return () => win.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(fn, 32);
  return () => window.clearTimeout(id);
}

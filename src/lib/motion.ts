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

export const PSN_SPRING = {
  /** Tactile micro-feedback (keycaps, pills, buttons). */
  snappy: { type: "spring" as const, stiffness: 520, damping: 38 },
  /** Weighted physical tilt for glass/device surfaces. */
  tilt: { stiffness: 165, damping: 20, mass: 0.55 },
} as const;

/** Window event emitted only on state transitions when opaque ash covers PrismFlow. */
export const PRISM_COVER_EVENT = "psn:prism-cover";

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

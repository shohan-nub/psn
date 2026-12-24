/**
 * Shared GSAP + ScrollTrigger bootstrap for PSN Studio.
 *
 * Ensures:
 *  - `ScrollTrigger` is registered once across all scroll-driven sections.
 *  - `gsap.ticker` runs at the browser's native `requestAnimationFrame` cadence
 *    (60Hz / 90Hz / 120Hz / 144Hz+) without forcing a 60 FPS cap.
 *  - `lagSmoothing(500, 33)` prevents jarring jumps after background-tab pauses
 *    while preserving full high-refresh smoothness during active scrolling.
 *  - `ScrollTrigger.config({ ignoreMobileResize: true, limitCallbacks: true })`
 *    prevents mobile browser URL-bar layout recalculation storms and skips
 *    redundant offscreen ScrollTrigger callbacks.
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

let configured = false;

export function ensureGsapScrollTrigger(): {
  gsap: typeof gsap;
  ScrollTrigger: typeof ScrollTrigger;
} {
  if (!configured && typeof window !== "undefined") {
    configured = true;
    gsap.registerPlugin(ScrollTrigger);
    gsap.ticker.lagSmoothing(500, 33);
    ScrollTrigger.config({
      ignoreMobileResize: true,
      limitCallbacks: true,
    });
  }
  return { gsap, ScrollTrigger };
}

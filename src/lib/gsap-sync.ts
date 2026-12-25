/**
 * Shared GSAP + ScrollTrigger bootstrap and serialized idle pin-setup queue
 * for PSN Studio.
 *
 * Ensures:
 *  - `ScrollTrigger` is registered once across all scroll-driven sections.
 *  - `gsap.ticker` runs at the browser's native `requestAnimationFrame` cadence
 *    (60Hz / 90Hz / 120Hz / 144Hz+) without forcing a 60 FPS cap.
 *  - `gsap.config({ autoSleep: 60 })` puts the ticker to sleep promptly once
 *    active timelines settle so idle Hero rendering runs on a single rAF loop.
 *  - `lagSmoothing(500, 33)` prevents jarring jumps after background-tab pauses.
 *  - `ScrollTrigger.config({ ignoreMobileResize: true, limitCallbacks: true })`
 *    prevents mobile URL-bar refresh storms and skips offscreen callbacks.
 *  - `scheduleIdlePinSetup` serializes lightweight pin-spacer setups with a
 *    180ms breathing gap between sections so no two pin setups or script loads
 *    ever stack into a multi-frame Hero stutter.
 */

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { scheduleIdleTask } from "@/lib/motion";

let configured = false;

export function ensureGsapScrollTrigger(): {
  gsap: typeof gsap;
  ScrollTrigger: typeof ScrollTrigger;
} {
  if (!configured && typeof window !== "undefined") {
    configured = true;
    gsap.registerPlugin(ScrollTrigger);
    gsap.config({ autoSleep: 60 });
    gsap.ticker.lagSmoothing(500, 33);
    ScrollTrigger.config({
      ignoreMobileResize: true,
      limitCallbacks: true,
    });
  }
  return { gsap, ScrollTrigger };
}

interface PinSetupJob {
  priority: number;
  cancelled: boolean;
  run: () => void;
}

const pinQueue: PinSetupJob[] = [];
let pinBusy = false;
let cancelActiveIdle: (() => void) | null = null;
let gapTimer = 0;

function drainPinQueue() {
  if (pinBusy || typeof window === "undefined") return;
  for (let i = pinQueue.length - 1; i >= 0; i--) {
    if (pinQueue[i]!.cancelled) pinQueue.splice(i, 1);
  }
  if (pinQueue.length === 0) return;

  pinQueue.sort((a, b) => a.priority - b.priority);
  const job = pinQueue.shift()!;
  pinBusy = true;

  cancelActiveIdle = scheduleIdleTask(() => {
    cancelActiveIdle = null;
    if (job.cancelled) {
      pinBusy = false;
      drainPinQueue();
      return;
    }
    try {
      job.run();
    } finally {
      gapTimer = window.setTimeout(() => {
        gapTimer = 0;
        pinBusy = false;
        drainPinQueue();
      }, 120);
    }
  }, 200);
}

/**
 * Schedules a lightweight ScrollTrigger pin-spacer setup in a serialized idle
 * slice separated by a 180ms breathing gap from sibling sections.
 */
export function scheduleIdlePinSetup(
  run: () => void,
  priority = 10,
): () => void {
  if (typeof window === "undefined") return () => {};
  const job: PinSetupJob = { priority, cancelled: false, run };
  pinQueue.push(job);
  drainPinQueue();

  return () => {
    job.cancelled = true;
    const idx = pinQueue.indexOf(job);
    if (idx !== -1) pinQueue.splice(idx, 1);
    if (pinQueue.length === 0 && pinBusy) {
      cancelActiveIdle?.();
      cancelActiveIdle = null;
      if (gapTimer) {
        window.clearTimeout(gapTimer);
        gapTimer = 0;
      }
      pinBusy = false;
    }
  };
}

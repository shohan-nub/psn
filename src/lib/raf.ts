/**
 * Centralized, refresh-rate-aware `requestAnimationFrame` scheduler for PSN Studio.
 *
 * Design goals:
 *  - ONE master `requestAnimationFrame` loop shared across all WebGL and Canvas
 *    renderers (PrismFlow, LiquidGlassRing, SpatialGallery, PixelFeatureCard,
 *    AuraCard, ContourFeatureSurface, PsnGlobeCanvas).
 *  - Native display cadence (60Hz, 90Hz, 120Hz, 144Hz+) — never hardcodes a
 *    universal 30/60/90 FPS cap.
 *  - VSync-aligned, clamped delta-time (`dt` in seconds) so all animation speeds
 *    stay identical regardless of display refresh rate.
 *  - Zero per-frame heap allocations during tick dispatch.
 *  - Automatically pauses when `document.hidden` is true or no subscribers are
 *    active, and resumes with zero delta-time jump.
 *  - Exposes a real-time `underPressure` signal derived from actual rolling
 *    frame times so heavy background shaders can gracefully step down ONLY on
 *    overloaded hardware without capping capable high-refresh displays.
 */

export interface FrameInfo {
  /** Monotonic VSync-aligned rAF timestamp in milliseconds. */
  now: number;
  /** Clamped delta time since previous frame in seconds (max `0.05`s). */
  dt: number;
  /** Monotonic tick counter while the scheduler is running. */
  frameCount: number;
  /** Rolling EMA of inter-frame duration in milliseconds. */
  avgFrameMs: number;
  /** True only when sustained real frame times indicate GPU/CPU pressure. */
  underPressure: boolean;
}

export type FrameCallback = (frame: FrameInfo) => void;

export interface SubscribeFrameOptions {
  /** Lower priority executes earlier in the frame. Default `20`. */
  priority?: number;
}

interface FrameEntry {
  fn: FrameCallback;
  priority: number;
}

const entries = new Map<FrameCallback, FrameEntry>();
let orderedEntries: FrameEntry[] = [];
let entriesDirty = false;

let rafId = 0;
let visibilityAttached = false;
let lastNow = 0;
let frameCount = 0;
let avgFrameMs = 16.67;
let pressureFrames = 0;
let reliefFrames = 0;
let underPressure = false;

// Reusable single FrameInfo object — zero per-frame allocations.
const frameInfo: FrameInfo = {
  now: 0,
  dt: 1 / 60,
  frameCount: 0,
  avgFrameMs: 16.67,
  underPressure: false,
};

function rebuildOrderedEntries() {
  orderedEntries = Array.from(entries.values()).sort(
    (a, b) => a.priority - b.priority,
  );
  entriesDirty = false;
}

function stopMasterLoop() {
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
  lastNow = 0;
}

function tickMaster(now: number) {
  rafId = 0;
  if (entries.size === 0 || (typeof document !== "undefined" && document.hidden)) {
    lastNow = 0;
    return;
  }

  // Schedule next frame immediately so native VSync cadence (60/90/120/144Hz)
  // is preserved even if a subscriber runs near the end of the budget.
  rafId = window.requestAnimationFrame(tickMaster);

  const rawMs = lastNow > 0 ? now - lastNow : Math.min(16.67, avgFrameMs);
  lastNow = now;

  // Ignore huge tab-resume / breakpoint stalls when tracking frame pacing.
  if (rawMs > 0.5 && rawMs < 120) {
    avgFrameMs = avgFrameMs * 0.92 + rawMs * 0.08;
    if (avgFrameMs > 28) {
      pressureFrames++;
      reliefFrames = 0;
      if (pressureFrames >= 12) underPressure = true;
    } else if (avgFrameMs < 20) {
      reliefFrames++;
      pressureFrames = 0;
      if (reliefFrames >= 24) underPressure = false;
    }
  }

  frameCount++;
  frameInfo.now = now;
  frameInfo.dt = Math.min(0.05, Math.max(0, rawMs / 1000));
  frameInfo.frameCount = frameCount;
  frameInfo.avgFrameMs = avgFrameMs;
  frameInfo.underPressure = underPressure;

  if (entriesDirty) rebuildOrderedEntries();

  const list = orderedEntries;
  for (let i = 0; i < list.length; i++) {
    list[i]!.fn(frameInfo);
  }
}

function ensureMasterLoop() {
  if (
    rafId ||
    entries.size === 0 ||
    typeof window === "undefined" ||
    (typeof document !== "undefined" && document.hidden)
  ) {
    return;
  }
  lastNow = 0;
  rafId = window.requestAnimationFrame(tickMaster);
}

function onVisibilityChange() {
  if (document.hidden) {
    stopMasterLoop();
  } else {
    ensureMasterLoop();
  }
}

function ensureVisibilityListener() {
  if (visibilityAttached || typeof document === "undefined") return;
  visibilityAttached = true;
  document.addEventListener("visibilitychange", onVisibilityChange);
}

function maybeDetachVisibilityListener() {
  if (!visibilityAttached || entries.size > 0 || typeof document === "undefined") {
    return;
  }
  visibilityAttached = false;
  document.removeEventListener("visibilitychange", onVisibilityChange);
}

/**
 * Subscribe a render/animation callback to the single shared refresh-rate-aware
 * `requestAnimationFrame` loop. Duplicate subscriptions for the same callback
 * update priority in place without double-invoking the callback.
 * Returns an idempotent unsubscribe function.
 */
export function subscribeFrame(
  fn: FrameCallback,
  options?: SubscribeFrameOptions,
): () => void {
  if (typeof window === "undefined") return () => {};
  const priority = options?.priority ?? 20;
  const existing = entries.get(fn);
  if (existing) {
    if (existing.priority !== priority) {
      existing.priority = priority;
      entriesDirty = true;
    }
  } else {
    entries.set(fn, { fn, priority });
    entriesDirty = true;
  }
  ensureVisibilityListener();
  ensureMasterLoop();

  let unsubscribed = false;
  return () => {
    if (unsubscribed) return;
    unsubscribed = true;
    if (!entries.delete(fn)) return;
    entriesDirty = true;
    if (entries.size === 0) {
      stopMasterLoop();
      orderedEntries = [];
      maybeDetachVisibilityListener();
    }
  };
}

/**
 * Helper for heavy background shaders: returns `true` only when sustained
 * measured frame times indicate real GPU/CPU pressure, allowing an alternate
 * frame skip without ever capping capable 60Hz/90Hz/120Hz/144Hz displays.
 */
export function shouldSkipAdaptiveFrame(
  frame: FrameInfo,
  isInteracting = false,
): boolean {
  return !isInteracting && frame.underPressure && (frame.frameCount & 1) === 1;
}

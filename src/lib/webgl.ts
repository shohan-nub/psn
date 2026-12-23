/**
 * Shared scroll-velocity monitor, module-only prefetcher, and sequential
 * idle WebGL initialization coordinator for PSN Studio.
 *
 * Design goals:
 *  - One passive window `scroll` listener shared across all visual layers
 *    (PrismFlow, LiquidGlassRing, SpatialGallery, PixelField, AuraCard).
 *  - Keep JS module prefetching (`import(...)`) strictly separate from WebGL
 *    context creation (`canvas.getContext("webgl")`).
 *  - Never initialize multiple below-the-fold WebGL contexts concurrently or
 *    in the middle of active/rapid scrolling.
 *  - Schedule deferred WebGL context creation inside `requestIdleCallback`
 *    (with a safe `setTimeout` fallback) once scrolling settles, with a
 *    bounded visibility fallback so continuous slow scrolling still mounts.
 */

import { scheduleIdleTask } from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  1. Module-Only Prefetcher (zero React mount / zero WebGL creation)        */
/* -------------------------------------------------------------------------- */

const prefetchedModules = new Map<string, Promise<unknown>>();

export function prefetchModuleOnce(
  key: string,
  loader: () => Promise<unknown>,
): void {
  if (typeof window === "undefined" || prefetchedModules.has(key)) return;
  const p = loader().catch(() => {
    prefetchedModules.delete(key);
  });
  prefetchedModules.set(key, p);
}

/* -------------------------------------------------------------------------- */
/*  2. Shared Passive Scroll & Fast-Scroll Tracker                            */
/* -------------------------------------------------------------------------- */

type FastScrollListener = (fast: boolean) => void;
type ScrollTickListener = () => void;
type SettleListener = () => void;

const fastListeners = new Set<FastScrollListener>();
const tickListeners = new Set<ScrollTickListener>();
const settleListeners = new Set<SettleListener>();

let scrollAttached = false;
let lastScrollY = 0;
let lastScrollT = 0;
let scrollingActive = false;
let fastScrollingActive = false;
let scrollSettleTimer = 0;
let fastSettleTimer = 0;

function notifyFast(next: boolean) {
  if (fastScrollingActive === next) return;
  fastScrollingActive = next;
  fastListeners.forEach((fn) => fn(next));
}

function flushSettled() {
  if (scrollingActive || fastScrollingActive || settleListeners.size === 0) {
    return;
  }
  const cbs = Array.from(settleListeners);
  settleListeners.clear();
  cbs.forEach((fn) => fn());
}

function onWindowScroll() {
  const now = performance.now();
  const y = window.scrollY;
  const dy = Math.abs(y - lastScrollY);
  const dt = Math.max(8, now - lastScrollT);
  lastScrollY = y;
  lastScrollT = now;

  scrollingActive = true;
  if (scrollSettleTimer) window.clearTimeout(scrollSettleTimer);
  scrollSettleTimer = window.setTimeout(() => {
    scrollSettleTimer = 0;
    scrollingActive = false;
    flushSettled();
  }, 145);

  const velocityPxPerMs = dy / dt;
  if (velocityPxPerMs > 1.55 || dy > 115) {
    notifyFast(true);
    if (fastSettleTimer) window.clearTimeout(fastSettleTimer);
    fastSettleTimer = window.setTimeout(() => {
      fastSettleTimer = 0;
      notifyFast(false);
      flushSettled();
    }, 125);
  }

  tickListeners.forEach((fn) => fn());
}

function ensureScrollListener() {
  if (scrollAttached || typeof window === "undefined") return;
  scrollAttached = true;
  lastScrollY = window.scrollY;
  lastScrollT = performance.now();
  window.addEventListener("scroll", onWindowScroll, { passive: true });
}

function maybeDetachScrollListener() {
  if (
    !scrollAttached ||
    fastListeners.size > 0 ||
    tickListeners.size > 0 ||
    settleListeners.size > 0
  ) {
    return;
  }
  scrollAttached = false;
  window.removeEventListener("scroll", onWindowScroll);
  if (scrollSettleTimer) {
    window.clearTimeout(scrollSettleTimer);
    scrollSettleTimer = 0;
  }
  if (fastSettleTimer) {
    window.clearTimeout(fastSettleTimer);
    fastSettleTimer = 0;
  }
  scrollingActive = false;
  fastScrollingActive = false;
}

export function isScrolling(): boolean {
  return scrollingActive;
}

export function isFastScrolling(): boolean {
  return fastScrollingActive;
}

export function subscribeFastScroll(listener: FastScrollListener): () => void {
  if (typeof window === "undefined") return () => {};
  ensureScrollListener();
  fastListeners.add(listener);
  if (fastScrollingActive) listener(true);
  return () => {
    fastListeners.delete(listener);
    maybeDetachScrollListener();
  };
}

export function subscribeScrollTick(listener: ScrollTickListener): () => void {
  if (typeof window === "undefined") return () => {};
  ensureScrollListener();
  tickListeners.add(listener);
  return () => {
    tickListeners.delete(listener);
    maybeDetachScrollListener();
  };
}

function waitForScrollSettle(cb: SettleListener): () => void {
  if (typeof window === "undefined") return () => {};
  ensureScrollListener();
  if (!scrollingActive && !fastScrollingActive) {
    cb();
    return () => {};
  }
  settleListeners.add(cb);
  return () => {
    settleListeners.delete(cb);
    maybeDetachScrollListener();
  };
}

/* -------------------------------------------------------------------------- */
/*  3. Sequential Idle WebGL Context Initialization Queue                     */
/* -------------------------------------------------------------------------- */

interface WebGLInitJob {
  priority: number;
  deferWhileScrolling: boolean;
  requireVisible: boolean;
  maxWaitWhileVisibleMs: number;
  enqueuedAt: number;
  cancelled: boolean;
  isVisible: () => boolean;
  onInit: () => void;
}

const initQueue: WebGLInitJob[] = [];
let queueBusy = false;
let activeCancelIdle: (() => void) | null = null;
let activeCancelSettle: (() => void) | null = null;
let activeGapTimer = 0;
let activeFallbackTimer = 0;

function clearQueueTimers() {
  activeCancelIdle?.();
  activeCancelIdle = null;
  activeCancelSettle?.();
  activeCancelSettle = null;
  if (activeGapTimer) {
    window.clearTimeout(activeGapTimer);
    activeGapTimer = 0;
  }
  if (activeFallbackTimer) {
    window.clearTimeout(activeFallbackTimer);
    activeFallbackTimer = 0;
  }
}

function pruneCancelled() {
  for (let i = initQueue.length - 1; i >= 0; i--) {
    if (initQueue[i]!.cancelled) initQueue.splice(i, 1);
  }
}

function processQueue() {
  if (queueBusy || typeof window === "undefined") return;
  pruneCancelled();
  if (initQueue.length === 0) return;

  // Prefer eligible visible jobs first, then priority, then FIFO order.
  initQueue.sort((a, b) => {
    const av = a.isVisible() ? 0 : 1;
    const bv = b.isVisible() ? 0 : 1;
    if (av !== bv) return av - bv;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.enqueuedAt - b.enqueuedAt;
  });

  const job = initQueue.find((j) => !j.requireVisible || j.isVisible());
  if (!job) return;

  const now = performance.now();

  // Never initialize during rapid scrolling.
  if (fastScrollingActive) {
    queueBusy = true;
    activeCancelSettle = waitForScrollSettle(() => {
      queueBusy = false;
      activeCancelSettle = null;
      processQueue();
    });
    return;
  }

  // Defer while the user is actively scrolling unless the element has been
  // continuously visible past the bounded max-wait deadline during slow scroll.
  if (job.deferWhileScrolling && scrollingActive) {
    const elapsed = now - job.enqueuedAt;
    const timedOut =
      job.maxWaitWhileVisibleMs > 0 && elapsed >= job.maxWaitWhileVisibleMs;

    if (!timedOut) {
      queueBusy = true;
      activeCancelSettle = waitForScrollSettle(() => {
        clearQueueTimers();
        queueBusy = false;
        processQueue();
      });

      if (job.maxWaitWhileVisibleMs > 0) {
        const waitMs = Math.max(160, job.maxWaitWhileVisibleMs - elapsed);
        activeFallbackTimer = window.setTimeout(() => {
          activeFallbackTimer = 0;
          activeCancelSettle?.();
          activeCancelSettle = null;
          queueBusy = false;
          processQueue();
        }, waitMs);
      }
      return;
    }
  }

  // Claim the next idle period and run exactly ONE WebGL context creation,
  // then yield a brief breathing gap before allowing any next queued context.
  queueBusy = true;
  activeCancelIdle = scheduleIdleTask(() => {
    activeCancelIdle = null;
    if (job.cancelled) {
      queueBusy = false;
      processQueue();
      return;
    }

    // Re-check right before calling getContext("webgl") in case the user
    // started a rapid flick or scrolled completely away while waiting.
    if (fastScrollingActive || (job.requireVisible && !job.isVisible())) {
      queueBusy = false;
      processQueue();
      return;
    }

    const idx = initQueue.indexOf(job);
    if (idx !== -1) initQueue.splice(idx, 1);

    try {
      job.onInit();
    } finally {
      // Yield >= 90ms before initializing any subsequent WebGL context so two
      // contexts never stack into a single frame spike or ANGLE queue stall.
      activeGapTimer = window.setTimeout(() => {
        activeGapTimer = 0;
        queueBusy = false;
        processQueue();
      }, 90);
    }
  }, 260);
}

/** Notify the WebGL init queue when a queued section enters visibility. */
export function nudgeWebGLQueue(): void {
  processQueue();
}

export interface ScheduleWebGLInitOptions {
  /** Lower numbers run earlier when multiple canvases are queued. Default `10`. */
  priority?: number;
  /** Defer while active scrolling is occurring. Default `true`. */
  deferWhileScrolling?: boolean;
  /** Require `isVisible()` to be true before claiming WebGL init. Default `true`. */
  requireVisible?: boolean;
  /**
   * Max ms to wait while visible during continuous slow scrolling before
   * initializing on idle anyway. Default `1600`.
   */
  maxWaitWhileVisibleMs?: number;
  /** Live visibility check so rapid scroll-through doesn't steal priority. */
  isVisible?: () => boolean;
  /** Called once in an idle slice to run `canvas.getContext("webgl")`. */
  onInit: () => void;
}

/**
 * Schedules a below-the-fold WebGL context initialization sequentially on an
 * idle slice (via `requestIdleCallback` with fallback), avoiding active/rapid
 * scroll spikes and simultaneous multi-context stalls.
 */
export function scheduleWebGLInit(
  options: ScheduleWebGLInitOptions,
): () => void {
  if (typeof window === "undefined") return () => {};
  ensureScrollListener();

  const job: WebGLInitJob = {
    priority: options.priority ?? 10,
    deferWhileScrolling: options.deferWhileScrolling ?? true,
    requireVisible: options.requireVisible ?? true,
    maxWaitWhileVisibleMs: options.maxWaitWhileVisibleMs ?? 1600,
    enqueuedAt: performance.now(),
    cancelled: false,
    isVisible: options.isVisible ?? (() => true),
    onInit: options.onInit,
  };

  initQueue.push(job);
  processQueue();

  return () => {
    job.cancelled = true;
    const idx = initQueue.indexOf(job);
    if (idx !== -1) initQueue.splice(idx, 1);
    if (initQueue.length === 0 && queueBusy) {
      clearQueueTimers();
      queueBusy = false;
    }
    maybeDetachScrollListener();
  };
}

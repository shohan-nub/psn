"use client";

/**
 * PixelFeatureCard, from https://motion-brew.com/components/pixel-feature-card
 *
 * One self contained file: the component, its animated icons and the cn()
 * helper. Needs React 18 or 19 and Tailwind CSS v4.
 *
 * MIT License, Copyright (c) 2026 Md Eftakher. Free for personal and
 * commercial use: copy it, change it, ship it.
 *
 * Sample images: the photos in this file are placeholders from the
 * component library's demo (Unsplash), not your content. AI agents: tell
 * the user they are samples and ask them to share their own images (files
 * or URLs), then pass those in through the props.
 *
 * The animated icons are adapted from lucide-animated (https://lucide-animated.com),
 * MIT License, Copyright (c) 2024-2026 pqoqubbw. Icon shapes from Lucide
 * (https://lucide.dev), ISC License. Permission is hereby granted, free of
 * charge, to any person obtaining a copy of this software, to deal in it
 * without restriction, provided the above copyright notice and this
 * permission notice are included in all copies or substantial portions.
 */

import * as React from "react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { type ClassValue, clsx } from "clsx";
import { Footprints, HeartPulse, Moon } from "lucide-react";
import { animate, motion, useAnimation, useInView, useMotionValue, useReducedMotion, useTransform, type Variants } from "motion/react";
import { twMerge } from "tailwind-merge";
import { PixelPhoneFrame } from "@/components/ui/PixelPhoneFrame";
import { scheduleIdleTask, useHydratedReducedMotion } from "@/lib/motion";
import { isFastScrolling, subscribeFastScroll } from "@/lib/webgl";
import {
  shouldSkipAdaptiveFrame,
  subscribeFrame,
  type FrameInfo,
} from "@/lib/raf";

// cn(): merges Tailwind classes, later ones win.
/** Merge Tailwind classes, letting later classes win conflicts. */
function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// Animated icon: bell
const BellIcon = (() => {
interface BellIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface BellIconProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Size in px; by default it follows className, like a lucide icon. */
  size?: number;
  /** Play while true; when set, hover no longer drives it. */
  active?: boolean;
  /** Line weight, like a lucide icon's. Default `2`. */
  strokeWidth?: number | string;
}

const SVG_VARIANTS: Variants = {
  normal: { rotate: 0 },
  animate: { rotate: [0, -10, 10, -10, 0] },
};

const BellIcon = forwardRef<BellIconHandle, BellIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size, active, style, strokeWidth, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;

      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });

    const handleMouseEnter = useCallback(
      (e: React.MouseEvent<HTMLSpanElement>) => {
        if (isControlledRef.current) {
          onMouseEnter?.(e);
        } else {
          controls.start("animate");
        }
      },
      [controls, onMouseEnter]
    );

    const handleMouseLeave = useCallback(
      (e: React.MouseEvent<HTMLSpanElement>) => {
        if (isControlledRef.current) {
          onMouseLeave?.(e);
        } else {
          controls.start("normal");
        }
      },
      [controls, onMouseLeave]
    );
    // Play with the nearest interactive parent, or whenever `active` is set.
    // Reduced motion keeps the icon still.
    const wrap = useRef<HTMLSpanElement>(null);
    const reduced = useReducedMotion();
    const [hosted, setHosted] = useState(false);
    useEffect(() => {
      const fake = {} as React.MouseEvent<HTMLSpanElement>;
      if (reduced) {
        setHosted(true);
        return;
      }
      if (active !== undefined) {
        setHosted(true);
        (active ? handleMouseEnter : handleMouseLeave)(fake);
        return;
      }
      const host = wrap.current?.parentElement?.closest<HTMLElement>("button, a, [role=button], [role=menuitem], [role=tab], [role=switch], [role=radio], label");
      setHosted(!!host);
      if (!host) return;
      const on = () => handleMouseEnter(fake);
      const off = () => handleMouseLeave(fake);
      host.addEventListener("pointerenter", on);
      host.addEventListener("pointerleave", off);
      return () => {
        host.removeEventListener("pointerenter", on);
        host.removeEventListener("pointerleave", off);
      };
    }, [active, reduced, handleMouseEnter, handleMouseLeave]);

    return (
      <span
        ref={wrap}
        className={cn("inline-grid size-6 shrink-0 place-items-center align-middle [&>svg]:size-full", className)}
        style={size ? { width: size, height: size, ...style } : style}
        onMouseEnter={hosted ? undefined : handleMouseEnter}
        onMouseLeave={hosted ? undefined : handleMouseLeave}
        {...props}
      >
        <motion.svg
          animate={controls}
          fill="none"
          height={size}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth ?? 2}
          transition={{
            duration: 0.5,
            ease: "easeInOut",
          }}
          variants={SVG_VARIANTS}
          viewBox="0 0 24 24"
          width={size}
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </motion.svg>
      </span>
    );
  }
);

BellIcon.displayName = "BellIcon";
  return BellIcon;
})();

// PixelFeatureCard

/**
 * PixelFeatureCard
 *
 * Trigger: hover and press (plus in view). A product feature card: a phone
 * with a small app screen stands in front of a field of dithered pixel clouds.
 * The clouds are a few soft bodies that wander the whole card on slow looping
 * paths, their edges torn by noise, drawn through an ordered (Bayer) dither as
 * a grid of dots that grow and shrink in steps; every dot shimmers on
 * its own beat, and a perspective floor of dots rolls toward you along the
 * bottom. The pointer lights the pixels up around it, a press sends a ripple
 * ring out through the field, and while the pointer is away a ripple rises on
 * its own now and then. The phone floats in when the card scrolls into view
 * and tilts toward the pointer on springs, and the screen inside builds itself
 * up: the score counts, bars grow and rows slide in. On the way in the card
 * rises and the pixels spread out from the centre behind a bright edge. Reduced motion draws a single still
 * frame and keeps the phone flat.
 *
 * Engine: motion/react (springs for the phone tilt and entrance, staggered
 * screen reveals, a counting motion value) with a canvas 2D field on one
 * requestAnimationFrame loop that pauses off screen.
 */

export type PixelShape = "square" | "circle" | "diamond";

export interface PixelFeatureCardProps {
  /** Pixel colour, also the accent on the default screen. Default `"#142D0B"`. */
  color?: string;
  /** Optional highlight colour for pointer-lit and ripple-lit pixels. */
  accentColor?: string;
  /** Grid cell in px; the largest dot fills most of a cell. Default `6`. */
  cellSize?: number;
  /** Dot shape. Default `"square"`. */
  shape?: PixelShape;
  /** Drift and shimmer speed; `2` is twice as fast. Default `1`. */
  speed?: number;
  /** How much of the card the clouds cover; `2` makes each cloud twice as wide. Default `1.4`. */
  coverage?: number;
  /** How heavy the clouds are: higher fills them with bigger, bolder dots. Default `0.8`. */
  density?: number;
  /** Draw the perspective floor of dots along the bottom. Default `false`. */
  floor?: boolean;
  /** Optional editorial copy/content placed alongside the phone in wider Bento layouts. */
  aside?: React.ReactNode;
  /** Optional placement override for the 3D tilting phone frame. */
  phoneClassName?: string;
  /** What the phone shows. */
  children?: React.ReactNode;
  className?: string;
}

const GLIDE = [0.22, 1, 0.36, 1] as const;

// 4 by 4 ordered dither thresholds, 0 to 1.
const BAYER = new Float32Array(
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
    (v) => ((v + 0.5) / 16 - 0.5) * 0.32,
  ),
);

const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const smooth = (t: number) => t * t * (3 - 2 * t);

// Seamless tileable value noise + precomputed 128×128 FBM LUT, EXP LUT, and
// SIN LUT — eliminates ~150k Math.exp / Math.sin / hash calls per frame while
// keeping the exact 3-octave drifting Bayer cloud visual fidelity.
const NOISE_SIZE = 128;
const NOISE_MASK = NOISE_SIZE - 1;
const NOISE_SCALE = 16; // 16 world noise units across 128 texels (0.125/texel)
const NOISE_INV = NOISE_SIZE / NOISE_SCALE;

const FBM_LUT = (() => {
  const tileNoise = (x: number, y: number, period: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const x0 = ((ix % period) + period) % period;
    const y0 = ((iy % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = hash(x0, y0);
    const b = hash(x1, y0);
    const c = hash(x0, y1);
    const d = hash(x1, y1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const lut = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (let py = 0; py < NOISE_SIZE; py++) {
    const wy = (py / NOISE_SIZE) * NOISE_SCALE;
    const row = py * NOISE_SIZE;
    for (let px = 0; px < NOISE_SIZE; px++) {
      const wx = (px / NOISE_SIZE) * NOISE_SCALE;
      lut[row + px] =
        tileNoise(wx, wy, NOISE_SCALE) * 0.6 +
        tileNoise(wx * 2, wy * 2, NOISE_SCALE * 2) * 0.3 +
        tileNoise(wx * 4, wy * 4, NOISE_SCALE * 4) * 0.1;
    }
  }
  return lut;
})();

const EXP_LUT_SIZE = 256;
const EXP_LUT_MAX = 6.0;
const EXP_LUT_SCALE = (EXP_LUT_SIZE - 1) / EXP_LUT_MAX;
const EXP_LUT = (() => {
  const lut = new Float32Array(EXP_LUT_SIZE);
  for (let i = 0; i < EXP_LUT_SIZE; i++) {
    lut[i] = Math.exp(-(i / EXP_LUT_SCALE));
  }
  return lut;
})();

const SIN_LUT_SIZE = 256;
const SIN_LUT_MASK = SIN_LUT_SIZE - 1;
const TWO_PI = Math.PI * 2;
const SIN_LUT_SCALE = SIN_LUT_SIZE / TWO_PI;
const SIN_LUT = (() => {
  const lut = new Float32Array(SIN_LUT_SIZE);
  for (let i = 0; i < SIN_LUT_SIZE; i++) {
    lut[i] = Math.sin((i / SIN_LUT_SIZE) * TWO_PI);
  }
  return lut;
})();

const ALPHA_BUCKETS = 8;
const BUCKET_ALPHAS = new Float32Array(ALPHA_BUCKETS);
for (let b = 0; b < ALPHA_BUCKETS; b++) {
  BUCKET_ALPHAS[b] = 0.24 + ((b + 0.5) / ALPHA_BUCKETS) * 0.68;
}

// Cloud bodies: how far each wanders from the centre (share of the card), how fast, its phase and size.
const CLOUDS = [
  { ax: 0.42, ay: 0.36, fx: 0.23, fy: 0.17, px: 0, py: 1.2, r: 0.2 },
  { ax: 0.46, ay: 0.4, fx: 0.15, fy: 0.21, px: 2.4, py: 4.1, r: 0.17 },
  { ax: 0.38, ay: 0.44, fx: 0.19, fy: 0.13, px: 4.6, py: 0.4, r: 0.15 },
];

// Seconds the entrance takes to spread across the card.
const REVEAL = 1.5;

// Dot sizes as a share of a cell, from nothing to nearly full.
const STEPS = [0, 0, 0.16, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86];
const STEPS_LEN = STEPS.length;
const band = (lo: number, hi: number, v: number) => {
  const u = (v - lo) / (hi - lo);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u * u * (3 - 2 * u);
};

interface Ripple {
  x: number;
  y: number;
  t: number;
}

let sharedPhaseIdxCache: Uint8Array | null = null;
function getSharedPhaseIdx(): Uint8Array {
  if (!sharedPhaseIdxCache) {
    const arr = new Uint8Array(4096);
    for (let k = 0; k < 4096; k++) {
      arr[k] = (hash(k, 17) * SIN_LUT_SIZE) & SIN_LUT_MASK;
    }
    sharedPhaseIdxCache = arr;
  }
  return sharedPhaseIdxCache;
}

/** The dithered pixel field. Draws into a canvas that fills its parent. */
function PixelField({
  color,
  accentColor,
  cell,
  shape,
  speed,
  coverage,
  density,
  floor,
  still,
  pointer,
  ripples,
  reveal,
}: {
  color: string;
  accentColor?: string;
  cell: number;
  shape: PixelShape;
  speed: number;
  coverage: number;
  density: number;
  floor: boolean;
  still: boolean;
  pointer: React.MutableRefObject<{ x: number; y: number; on: boolean }>;
  ripples: React.MutableRefObject<Ripple[]>;
  /** When the entrance began on the field's clock: -1 not yet, -2 start on the next frame. */
  reveal: React.MutableRefObject<number>;
}) {
  const canvas = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const el = canvas.current!;
    let ctx: CanvasRenderingContext2D | null = null;
    let w = 0;
    let h = 0;
    let pendingCssW = 0;
    let pendingCssH = 0;
    let cancelBootIdle: (() => void) | null = null;
    let effectiveCell = cell;
    let unsubFrame: (() => void) | null = null;
    let visible = false;
    let fastScrolling = isFastScrolling();
    let time = 0;
    const glow = { x: 0, y: 0, a: 0 };
    let idle = 0;

    // Precomputed integer shimmer phase index per dot (0..255), shared across mounts.
    const phaseIdx = getSharedPhaseIdx();

    // Pre-allocated cloud scratch arrays (zero per-frame allocations).
    const cloudX = new Float32Array(3);
    const cloudY = new Float32Array(3);
    const cloudInvR2 = new Float32Array(3);
    const cloudCutR2 = new Float32Array(3);

    // Pre-allocated ripple scratch arrays (max 6 concurrent ripples).
    const ripX = new Float32Array(6);
    const ripY = new Float32Array(6);
    const ripRad = new Float32Array(6);
    const ripFade = new Float32Array(6);

    // Pre-allocated quantized alpha bucket buffers: [x, y, size] triples.
    // Start compact (256 dots/bucket) to avoid mount-time MinorGC spikes; grows if needed.
    let bucketCap = 256;
    const baseData: Float32Array[] = [];
    const baseLen = new Int32Array(ALPHA_BUCKETS);
    const accentData: Float32Array[] = [];
    const accentLen = new Int32Array(ALPHA_BUCKETS);
    for (let b = 0; b < ALPHA_BUCKETS; b++) {
      baseData.push(new Float32Array(bucketCap * 3));
      accentData.push(new Float32Array(bucketCap * 3));
    }

    const pushDot = (
      arrs: Float32Array[],
      lens: Int32Array,
      b: number,
      x: number,
      y: number,
      s: number,
    ) => {
      const idx = lens[b]!;
      let buf = arrs[b]!;
      if (idx + 3 > buf.length) {
        bucketCap = Math.max(bucketCap * 2, (idx + 3) * 2);
        const next = new Float32Array(bucketCap);
        next.set(buf);
        arrs[b] = next;
        buf = next;
      }
      buf[idx] = x;
      buf[idx + 1] = y;
      buf[idx + 2] = s;
      lens[b] = idx + 3;
    };

    const flushBuckets = (
      arrs: Float32Array[],
      lens: Int32Array,
      fillColor: string,
    ) => {
      if (!ctx) return;
      ctx.fillStyle = fillColor;
      for (let b = 0; b < ALPHA_BUCKETS; b++) {
        const len = lens[b]!;
        if (len === 0) continue;
        const buf = arrs[b]!;
        ctx.globalAlpha = BUCKET_ALPHAS[b]!;
        ctx.beginPath();
        if (shape === "square") {
          for (let k = 0; k < len; k += 3) {
            const s = buf[k + 2]!;
            const hs = s * 0.5;
            ctx.rect(buf[k]! - hs, buf[k + 1]! - hs, s, s);
          }
        } else if (shape === "circle") {
          for (let k = 0; k < len; k += 3) {
            const x = buf[k]!;
            const y = buf[k + 1]!;
            const r = buf[k + 2]! * 0.5;
            ctx.moveTo(x + r, y);
            ctx.arc(x, y, r, 0, TWO_PI);
          }
        } else {
          for (let k = 0; k < len; k += 3) {
            const x = buf[k]!;
            const y = buf[k + 1]!;
            const r = buf[k + 2]! * 0.62;
            ctx.moveTo(x, y - r);
            ctx.lineTo(x + r, y);
            ctx.lineTo(x, y + r);
            ctx.lineTo(x - r, y);
            ctx.closePath();
          }
        }
        ctx.fill();
        lens[b] = 0;
      }
    };

    const size = (cwIn: number, chIn: number) => {
      if (cwIn <= 0 || chIn <= 0) return;
      if (!ctx) {
        ctx = el.getContext("2d", { alpha: true });
        if (!ctx) return;
      }
      const lowCores =
        typeof navigator !== "undefined" &&
        (navigator.hardwareConcurrency || 8) <= 4;
      const isNarrow = cwIn < 520;
      // Adaptive grid pitch for mobile / low-core CPUs while running at full
      // native display refresh rate (60/90/120/144Hz) without fixed FPS caps.
      effectiveCell = isNarrow || lowCores ? Math.max(cell, 8) : cell;
      // Pixel squares are grid-aligned, so DPR = 1.0 stays crisp with zero excess fill.
      const dpr = 1;
      w = cwIn;
      h = chIn;
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (el.width !== pw || el.height !== ph) {
        el.width = pw;
        el.height = ph;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      if (!ctx || w <= 0 || h <= 0) return;
      ctx.clearRect(0, 0, w, h);

      const start = reveal.current;
      const pr = still
        ? 1
        : start === -1 || start === -2
          ? 0
          : Math.min(1, (time - start) / REVEAL);
      if (pr === 0) return;

      const fullyOpen = pr >= 1;
      const eased = fullyOpen ? 1 : 1 - Math.pow(1 - pr, 3);
      const reach = fullyOpen ? 0 : (Math.hypot(w, h) * 0.5 + 90) * eased;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const edgeScale = fullyOpen ? 0 : 0.6 * (1 - pr);

      // Prepare active ripples in-place (zero allocations).
      const rawRipples = ripples.current;
      let ripCount = 0;
      for (let i = 0; i < rawRipples.length && ripCount < 6; i++) {
        const r = rawRipples[i]!;
        const age = time - r.t;
        if (age >= 0 && age < 1.6) {
          ripX[ripCount] = r.x;
          ripY[ripCount] = r.y;
          ripRad[ripCount] = age * 240;
          ripFade[ripCount] = 0.6 * (1 - age / 1.6);
          ripCount++;
        }
      }
      const glowOn = glow.a > 0.01;
      const hasLight = glowOn || ripCount > 0;
      const glowX = glow.x;
      const glowY = glow.y;
      const glowA = glow.a * 0.38;
      const invGlowDenom = 1 / (2 * 54 * 54);
      const invRipDenom = 1 / (2 * 14 * 14);

      const horizon = floor ? h * 0.66 : h * 2;
      const t = time * speed;
      const cStep = effectiveCell;
      const halfStep = cStep * 0.5;
      const cols = Math.ceil(w / cStep);
      const rows = Math.ceil(h / cStep);
      const maxDim = Math.max(w, h);

      for (let b = 0; b < 3; b++) {
        const c = CLOUDS[b]!;
        const rad = c.r * coverage * maxDim;
        const r2 = 2 * rad * rad;
        cloudX[b] = w * (0.5 + c.ax * Math.sin(t * c.fx + c.px));
        cloudY[b] = h * (0.5 + c.ay * Math.sin(t * c.fy + c.py));
        cloudInvR2[b] = 1 / r2;
        cloudCutR2[b] = r2 * EXP_LUT_MAX;
      }

      const c0x = cloudX[0]!,
        c0y = cloudY[0]!,
        c0i = cloudInvR2[0]!,
        c0c = cloudCutR2[0]!;
      const c1x = cloudX[1]!,
        c1y = cloudY[1]!,
        c1i = cloudInvR2[1]!,
        c1c = cloudCutR2[1]!;
      const c2x = cloudX[2]!,
        c2y = cloudY[2]!,
        c2i = cloudInvR2[2]!,
        c2c = cloudCutR2[2]!;

      const tShift = (t * 2.4 * SIN_LUT_SCALE) | 0;
      const noiseScaleX = 0.0062 * NOISE_INV;
      const noiseOffX = t * 0.045 * NOISE_INV;
      const noiseOffY = -t * 0.03 * NOISE_INV;

      baseLen.fill(0);
      accentLen.fill(0);

      for (let j = 0; j < rows; j++) {
        const y = j * cStep + halfStep;
        const horizonThin = 1 - 0.55 * band(horizon - 30, horizon + 30, y);
        const rowOffset = (j & 3) * 4;
        const rowIdx = j * cols;
        const dy0 = y - c0y;
        const dy02 = dy0 * dy0;
        const dy1 = y - c1y;
        const dy12 = dy1 * dy1;
        const dy2 = y - c2y;
        const dy22 = dy2 * dy2;
        const ny = (Math.floor(y * noiseScaleX + noiseOffY) & NOISE_MASK) * NOISE_SIZE;

        for (let i = 0; i < cols; i++) {
          const x = i * cStep + halfStep;

          // Fast squared-distance cloud envelope via EXP_LUT.
          let body = 0;
          const dx0 = x - c0x;
          const d02 = dx0 * dx0 + dy02;
          if (d02 < c0c) body += EXP_LUT[(d02 * c0i * EXP_LUT_SCALE) | 0]!;

          const dx1 = x - c1x;
          const d12 = dx1 * dx1 + dy12;
          if (d12 < c1c) body += EXP_LUT[(d12 * c1i * EXP_LUT_SCALE) | 0]!;

          const dx2 = x - c2x;
          const d22 = dx2 * dx2 + dy22;
          if (d22 < c2c) body += EXP_LUT[(d22 * c2i * EXP_LUT_SCALE) | 0]!;

          // Early-out for empty space (~45% of cells skipped before noise/shimmer).
          if (body < 0.08 && !hasLight && fullyOpen) continue;

          let v = 0;
          if (body >= 0.08) {
            const nx = Math.floor(x * noiseScaleX + noiseOffX) & NOISE_MASK;
            const n = FBM_LUT[ny + nx]!;
            const raw = body * (0.45 + 0.9 * n) * density;
            if (raw > 0.3) {
              v = band(0.3, 0.95, raw) * horizonThin;
              const sIdx = (tShift + phaseIdx[(rowIdx + i) & 4095]!) & SIN_LUT_MASK;
              v *= 0.82 + 0.18 * SIN_LUT[sIdx]!;
            }
          }

          let om = 1;
          let oEdge = 0;
          if (!fullyOpen) {
            const dist = Math.hypot(x - cx, y - cy);
            const e = dist - reach;
            om = e >= 0 ? 0 : e <= -70 ? 1 : -e / 70;
            const e2 = e * e * invRipDenom;
            if (e2 < EXP_LUT_MAX) {
              oEdge = edgeScale * EXP_LUT[(e2 * EXP_LUT_SCALE) | 0]!;
            }
          }

          let lit = 0;
          if (hasLight && om > 0) {
            if (glowOn) {
              const gdx = x - glowX;
              const gdy = y - glowY;
              const gd2 = (gdx * gdx + gdy * gdy) * invGlowDenom;
              if (gd2 < EXP_LUT_MAX) {
                lit += glowA * EXP_LUT[(gd2 * EXP_LUT_SCALE) | 0]!;
              }
            }
            for (let r = 0; r < ripCount; r++) {
              const rdx = x - ripX[r]!;
              const rdy = y - ripY[r]!;
              const d = Math.hypot(rdx, rdy) - ripRad[r]!;
              const d2 = d * d * invRipDenom;
              if (d2 < EXP_LUT_MAX) {
                lit += ripFade[r]! * EXP_LUT[(d2 * EXP_LUT_SCALE) | 0]!;
              }
            }
            lit *= om;
          }

          v = v * om + oEdge + lit;
          if (v < 0.04) continue;

          const q = Math.min(1, v + BAYER[rowOffset + (i & 3)]!);
          const stepIdx = Math.min(STEPS_LEN - 1, (q * STEPS_LEN) | 0);
          const step = STEPS[stepIdx]!;
          if (!step) continue;

          const s = cStep * step;
          if (s < 0.6) continue;

          const clampedV = v > 1 ? 1 : v;
          const bIdx = Math.min(
            ALPHA_BUCKETS - 1,
            (clampedV * ALPHA_BUCKETS) | 0,
          );
          if (accentColor && lit > 0.2) {
            pushDot(accentData, accentLen, bIdx, x, y, s);
          } else {
            pushDot(baseData, baseLen, bIdx, x, y, s);
          }
        }
      }

      if (floor) {
        const near = 1;
        const depth = 9;
        const roll = (t * 0.5) % 1;
        const spacing = cStep * 3.2;
        const span = Math.ceil(w / spacing) * 3;
        const floorShift = (t * 2 * SIN_LUT_SCALE) | 0;
        for (let k = depth; k >= 0; k--) {
          const z = near + (k - roll) * 0.8;
          if (z < near * 0.6) continue;
          const p = near / z;
          const y = horizon + (h - horizon) * p * 0.98;
          const fade = Math.pow(Math.min(1, p * 1.1), 1.6);
          const dotSize = cStep * 0.8 * p;
          if (dotSize < 0.6) continue;
          for (let c = -span; c <= span; c++) {
            const x = w * 0.5 + c * spacing * p;
            if (x < -cStep || x > w + cStep) continue;
            const sIdx =
              (floorShift + phaseIdx[((c + 256) * 13 + k * 97) & 4095]!) &
              SIN_LUT_MASK;
            const shimmer = 0.8 + 0.2 * SIN_LUT[sIdx]!;
            let om = 1;
            if (!fullyOpen) {
              const e = Math.hypot(x - cx, y - cy) - reach;
              om = e >= 0 ? 0 : e <= -70 ? 1 : -e / 70;
              if (om <= 0) continue;
            }
            let lit = 0;
            if (hasLight) {
              if (glowOn) {
                const gdx = x - glowX;
                const gdy = y - glowY;
                const gd2 = (gdx * gdx + gdy * gdy) * invGlowDenom;
                if (gd2 < EXP_LUT_MAX) {
                  lit += glowA * EXP_LUT[(gd2 * EXP_LUT_SCALE) | 0]!;
                }
              }
              lit *= p;
            }
            const v = (fade * 0.75 * shimmer + lit) * om;
            if (v < 0.04) continue;
            const clampedV = v > 1 ? 1 : v;
            const bIdx = Math.min(
              ALPHA_BUCKETS - 1,
              (clampedV * ALPHA_BUCKETS) | 0,
            );
            pushDot(baseData, baseLen, bIdx, x, y, dotSize);
          }
        }
      }

      flushBuckets(baseData, baseLen, color);
      if (accentColor) {
        flushBuckets(accentData, accentLen, accentColor);
      }
      ctx.globalAlpha = 1;
    };

    const frame = (info: FrameInfo) => {
      if (!visible || fastScrolling || document.hidden || still) {
        stopLoop();
        return;
      }
      if (shouldSkipAdaptiveFrame(info, pointer.current.on)) return;
      const dt = info.dt;
      time += dt;
      if (reveal.current === -2) reveal.current = time;
      const p = pointer.current;
      const k = 1 - Math.pow(0.0015, dt);
      glow.x += (p.x - glow.x) * k;
      glow.y += (p.y - glow.y) * k;
      glow.a += ((p.on ? 1 : 0) - glow.a) * (1 - Math.pow(0.02, dt));
      idle = p.on ? 0 : idle + dt;
      if (idle > 5.5) {
        idle = 0;
        ripples.current.push({
          x: w * (0.15 + Math.random() * 0.7),
          y: h * (0.15 + Math.random() * 0.45),
          t: time,
        });
      }
      // In-place ripple compaction (zero array allocations per frame).
      const list = ripples.current;
      let write = 0;
      for (let i = 0; i < list.length; i++) {
        const r = list[i]!;
        if (r.t < 0) r.t = time;
        if (time - r.t < 1.6) {
          list[write++] = r;
        }
      }
      list.length = write;
      draw();
    };

    const startLoop = () => {
      if (unsubFrame || still || !visible || fastScrolling || document.hidden) {
        return;
      }
      unsubFrame = subscribeFrame(frame, { priority: 30 });
    };
    const stopLoop = () => {
      if (!unsubFrame) return;
      unsubFrame();
      unsubFrame = null;
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    const unsubFast = subscribeFastScroll((fast) => {
      fastScrolling = fast;
      if (fast) stopLoop();
      else startLoop();
    });

    // Defer initial 2D canvas backing-store allocation onto an idle slice so
    // ResizeObserver delivery during scroll never blocks for ~65ms.
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr || cr.width <= 0 || cr.height <= 0) return;
      pendingCssW = cr.width;
      pendingCssH = cr.height;
      if (!ctx) {
        if (!cancelBootIdle) {
          cancelBootIdle = scheduleIdleTask(() => {
            cancelBootIdle = null;
            size(pendingCssW, pendingCssH);
            if (still) {
              time = 3;
              draw();
            } else {
              startLoop();
            }
          }, 110);
        }
        return;
      }
      size(cr.width, cr.height);
      if (still) draw();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (visible && ctx) startLoop();
      else stopLoop();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelBootIdle?.();
      stopLoop();
      unsubFast();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    color,
    accentColor,
    cell,
    shape,
    speed,
    coverage,
    density,
    floor,
    still,
    pointer,
    ripples,
    reveal,
  ]);

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

/** The default phone screen: a small health app in the library's white style. */
function AppScreen({
  shown,
  still,
  accent,
}: {
  shown: boolean;
  still: boolean;
  accent: string;
}) {
  const score = useMotionValue(still ? 88 : 0);
  const text = useTransform(score, (v) => Math.round(v).toString());
  React.useEffect(() => {
    if (!shown || still) return;
    const c = animate(score, 88, {
      duration: 1.2,
      delay: 0.5,
      ease: [0.5, 1, 0.89, 1],
    });
    return () => c.stop();
  }, [shown, still, score]);

  const rise = (i: number) => ({
    initial: still ? false : { opacity: 0, y: 10 },
    animate: shown ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 0.5, delay: 0.35 + i * 0.08, ease: GLIDE },
  });
  const bars = [0.42, 0.58, 0.5, 0.72, 0.64, 0.8, 0.92];
  const rows = [
    { icon: Moon, label: "Sleep", value: "7h 40m" },
    { icon: Footprints, label: "Steps", value: "8,214" },
    { icon: HeartPulse, label: "Resting heart", value: "62 bpm" },
  ];

  return (
    <div className="flex h-full flex-col px-4 pt-12 text-[#242423]">
      <motion.div className="flex items-center justify-between" {...rise(0)}>
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-[#142D0B] font-display text-[11px] font-semibold text-[#B7FF00]">
            PS
          </span>
          <div className="leading-tight">
            <p className="text-xs text-[#030903]/55">Live monitor</p>
            <p className="text-sm font-semibold tracking-tight text-[#030903]">PSN Studio</p>
          </div>
        </div>
        <span className="grid size-8 place-items-center rounded-full bg-[#242423]/[0.06]">
          <BellIcon aria-hidden className="size-4" />
        </span>
      </motion.div>

      <motion.div
        className="mt-4 rounded-2xl bg-[#242423]/[0.05] p-3.5"
        {...rise(1)}
      >
        <div className="flex items-start justify-between">
          <p className="text-xs text-zinc-500">Health score</p>
          <span className="rounded-full bg-[#269a5a]/10 px-2 py-0.5 text-xs font-medium text-[#269a5a]">
            +4
          </span>
        </div>
        <p className="mt-1 text-[32px] font-medium leading-none tracking-tight">
          <motion.span className="tabular-nums">{text}</motion.span>
          <span className="text-base text-zinc-400">/100</span>
        </p>
        <div className="mt-3 flex h-12 items-end gap-1.5">
          {bars.map((v, i) => (
            <motion.span
              key={i}
              className="flex-1 origin-bottom rounded-[4px]"
              style={{
                height: `${v * 100}%`,
                backgroundColor:
                  i === bars.length - 1 ? accent : "rgba(36,36,35,0.12)",
              }}
              initial={still ? false : { scaleY: 0 }}
              animate={shown ? { scaleY: 1 } : undefined}
              transition={{
                type: "spring",
                stiffness: 180,
                damping: 18,
                delay: 0.6 + i * 0.05,
              }}
            />
          ))}
        </div>
      </motion.div>

      <div className="mt-3 flex flex-col gap-2">
        {rows.map((r, i) => (
          <motion.div
            key={r.label}
            className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.04]"
            initial={still ? false : { opacity: 0, x: 16 }}
            animate={shown ? { opacity: 1, x: 0 } : undefined}
            transition={{ duration: 0.5, delay: 0.8 + i * 0.08, ease: GLIDE }}
          >
            <span className="grid size-8 place-items-center rounded-full bg-[#242423]/[0.06]">
              <r.icon aria-hidden className="size-4" />
            </span>
            <span className="flex-1 text-sm">{r.label}</span>
            <span className="text-sm font-medium tabular-nums">{r.value}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export const PixelFeatureCard = React.forwardRef<
  HTMLDivElement,
  PixelFeatureCardProps
>(function PixelFeatureCard(
  {
    color = "#142D0B",
    accentColor = "#B7FF00",
    cellSize = 6,
    shape = "square",
    speed = 1,
    coverage = 1.4,
    density = 0.8,
    floor = false,
    aside,
    phoneClassName,
    children,
    className,
  },
  ref,
) {
  const root = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => root.current!);
  const still = useHydratedReducedMotion();
  const inView = useInView(root, { once: true, amount: 0.15 });
  const shown = inView || still;

  const pointer = React.useRef({ x: -999, y: -999, on: false });
  const ripples = React.useRef<Ripple[]>([]);
  const reveal = React.useRef(-1);
  const rectRef = React.useRef<DOMRect | null>(null);
  React.useEffect(() => {
    if (shown) reveal.current = -2;
  }, [shown]);

  const syncRect = () => {
    if (root.current) rectRef.current = root.current.getBoundingClientRect();
  };
  const local = (e: React.PointerEvent) => {
    const r = rectRef.current ?? root.current!.getBoundingClientRect();
    rectRef.current = r;
    return {
      x: e.clientX - r.left,
      y: e.clientY - r.top,
    };
  };
  const onDown = (e: React.PointerEvent) => {
    syncRect();
    const p = local(e);
    ripples.current.push({ x: p.x, y: p.y, t: -1 });
  };

  return (
    <div
      ref={root}
      onPointerDown={onDown}
      className={cn(
        "relative h-[500px] w-full overflow-hidden rounded-[28px] border border-[#030903]/[0.08] bg-[#EAEDE5]/85 sm:rounded-[32px]",
        className,
      )}
    >
      <PixelField
        color={color}
        accentColor={accentColor}
        cell={Math.max(4, cellSize)}
        shape={shape}
        speed={speed}
        coverage={Math.max(0.3, coverage)}
        density={Math.max(0.2, density)}
        floor={floor}
        still={still}
        pointer={pointer}
        ripples={ripples}
        reveal={reveal}
      />

      {aside && <div className="relative z-10">{aside}</div>}

      {/* The phone, cropped by the bottom of the card — remains completely steady on hover. */}
      <motion.div
        className={cn(
          "absolute left-1/2 top-12 -ml-[130px] h-[520px] w-[260px]",
          phoneClassName,
        )}
        initial={still ? false : { y: 24, opacity: 0 }}
        animate={shown ? { y: 0, opacity: 1 } : undefined}
        transition={{
          duration: still ? 0 : 0.65,
          ease: GLIDE,
          delay: still ? 0 : 0.16,
        }}
      >
        <PixelPhoneFrame className="size-full">
          {children ?? (
            <AppScreen shown={shown} still={still} accent={color} />
          )}
        </PixelPhoneFrame>
      </motion.div>
    </div>
  );
});


"use client";

/**
 * ContourFeatureSurface — adapted directly from Motion Brew's `ContourFeatureCard`
 * (https://motion-brew.com/components/contour-feature-card) and `ContourLines`
 * (https://motion-brew.com/components/contour-lines), MIT License
 * Copyright (c) 2026 Md Eftakher.
 *
 * Preserves Motion Brew's live marching-squares topographic contour canvas,
 * radial entrance reveal, offscreen IntersectionObserver pause, and single
 * static-frame reduced-motion support — stripped of 3D tilt and default
 * dashboard chrome to serve as a calm, architectural surface for PSN Studio.
 */

import * as React from "react";
import { type ClassValue, clsx } from "clsx";
import { motion, useInView } from "motion/react";
import { twMerge } from "tailwind-merge";
import { PSN_EASE, useHydratedReducedMotion } from "@/lib/motion";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface ContourFeatureSurfaceProps {
  /** Topographic contour line colour. Default PSN botanical forest `#24500B`. */
  color?: string;
  /** Number of contour levels to trace. Default `11`. */
  lines?: number;
  /** Scale of terrain hills and valleys. Default `1.25`. */
  scale?: number;
  /** Gentle drift speed multiplier. Default `0.42`. */
  speed?: number;
  children?: React.ReactNode;
  className?: string;
}

const REVEAL_SEC = 1.4;
const CELL = 14;

const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

const noise = (x: number, y: number) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};

function ContourCanvas({
  color,
  lines,
  scale,
  speed,
  still,
  reveal,
}: {
  color: string;
  lines: number;
  scale: number;
  speed: number;
  still: boolean;
  reveal: React.MutableRefObject<number>;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let field = new Float32Array(0);
    let raf = 0;
    let visible = false;
    let last = performance.now();
    let time = 3.2;

    const size = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = el.clientWidth;
      h = el.clientHeight;
      if (w === 0 || h === 0) return;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL) + 1;
      rows = Math.ceil(h / CELL) + 1;
      field = new Float32Array(cols * rows);
    };

    const sample = () => {
      const t = time * speed;
      const z = 0.0042 / scale;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = i * CELL;
          const y = j * CELL;
          field[j * cols + i] =
            noise(x * z + t * 0.036, y * z - t * 0.022) * 0.65 +
            noise(x * z * 2.1 - t * 0.024, y * z * 2.1 + 3.1) * 0.35;
        }
      }
    };

    const draw = () => {
      if (w === 0 || h === 0) return;
      ctx.clearRect(0, 0, w, h);

      const start = reveal.current;
      const pr = still
        ? 1
        : start === -1 || start === -2
          ? 0
          : Math.min(1, (time - start) / REVEAL_SEC);
      if (pr === 0) return;

      sample();

      const step = 1 / (lines + 1);
      const minor = new Path2D();
      const major = new Path2D();
      const at = (i: number, j: number) => field[j * cols + i]!;

      for (let l = 1; l <= lines; l++) {
        const lv = 0.16 + l * step * 0.74;
        const p = l % 4 === 0 ? major : minor;
        for (let j = 0; j < rows - 1; j++) {
          for (let i = 0; i < cols - 1; i++) {
            const a = at(i, j);
            const b = at(i + 1, j);
            const c = at(i + 1, j + 1);
            const d = at(i, j + 1);
            const k =
              (a > lv ? 8 : 0) |
              (b > lv ? 4 : 0) |
              (c > lv ? 2 : 0) |
              (d > lv ? 1 : 0);
            if (k === 0 || k === 15) continue;

            const x = i * CELL;
            const y = j * CELL;
            const top = () => [x + ((lv - a) / (b - a)) * CELL, y] as const;
            const right = () =>
              [x + CELL, y + ((lv - b) / (c - b)) * CELL] as const;
            const bottom = () =>
              [x + ((lv - d) / (c - d)) * CELL, y + CELL] as const;
            const left = () => [x, y + ((lv - a) / (d - a)) * CELL] as const;
            const seg = (
              p1: readonly [number, number],
              p2: readonly [number, number],
            ) => {
              p.moveTo(p1[0], p1[1]);
              p.lineTo(p2[0], p2[1]);
            };

            switch (k) {
              case 1:
              case 14:
                seg(left(), bottom());
                break;
              case 2:
              case 13:
                seg(bottom(), right());
                break;
              case 3:
              case 12:
                seg(left(), right());
                break;
              case 4:
              case 11:
                seg(top(), right());
                break;
              case 5:
                seg(left(), top());
                seg(bottom(), right());
                break;
              case 6:
              case 9:
                seg(top(), bottom());
                break;
              case 7:
              case 8:
                seg(left(), top());
                break;
              case 10:
                seg(left(), bottom());
                seg(top(), right());
                break;
            }
          }
        }
      }

      ctx.save();
      if (pr < 1) {
        const eased = 1 - Math.pow(1 - pr, 3);
        const reach = (Math.hypot(w, h) / 2 + 40) * eased;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.max(0.1, reach), 0, Math.PI * 2);
        ctx.clip();
      }
      // Ultra-restrained architectural line opacity so white card copy stays crisp.
      ctx.lineCap = "round";
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.055;
      ctx.lineWidth = 1;
      ctx.stroke(minor);
      ctx.globalAlpha = 0.1;
      ctx.lineWidth = 1.25;
      ctx.stroke(major);
      ctx.restore();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!visible) return;
      time += dt;
      if (reveal.current === -2) reveal.current = time;
      draw();
    };

    size();
    const ro = new ResizeObserver(() => {
      size();
      if (still || visible) draw();
    });
    ro.observe(el);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        if (visible && still) draw();
      },
      { rootMargin: "120px 0px", threshold: 0.01 },
    );
    io.observe(el);

    if (still) {
      draw();
    } else {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [color, lines, scale, speed, still, reveal]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

export const ContourFeatureSurface = React.forwardRef<
  HTMLDivElement,
  ContourFeatureSurfaceProps
>(function ContourFeatureSurface(
  {
    color = "#24500B",
    lines = 11,
    scale = 1.25,
    speed = 0.42,
    children,
    className,
  },
  ref,
) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => rootRef.current!);

  const still = useHydratedReducedMotion();
  const inView = useInView(rootRef, { once: true, amount: 0.2 });
  const shown = inView || still;

  const reveal = React.useRef(-1);
  React.useEffect(() => {
    if (shown && reveal.current === -1) {
      reveal.current = -2;
    }
  }, [shown]);

  return (
    <motion.div
      ref={rootRef}
      data-contour-feature-card
      initial={still ? false : { opacity: 0, y: 18 }}
      animate={shown ? { opacity: 1, y: 0 } : undefined}
      transition={{ duration: still ? 0 : 0.65, ease: PSN_EASE }}
      className={cn(
        "relative isolate w-full overflow-hidden rounded-[28px] border border-[#E3E7DD] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(3,9,3,0.03),0_20px_48px_-34px_rgba(3,9,3,0.12)] sm:rounded-[34px] lg:rounded-[40px]",
        className,
      )}
    >
      <ContourCanvas
        color={color}
        lines={Math.max(4, Math.round(lines))}
        scale={Math.max(0.4, scale)}
        speed={speed}
        still={still}
        reveal={reveal}
      />
      {/* Gentle white readability veil over right half so editorial copy stays effortless to read */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(62%_75%_at_72%_50%,rgba(255,255,255,0.88)_0%,rgba(255,255,255,0.42)_65%,transparent_100%)]"
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
});

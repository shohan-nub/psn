"use client";

/**
 * TestimonialStack, from https://motion-brew.com/components/testimonial-stack
 *
 * One self contained file: the component and the cn()
 * helper. Needs React 18 or 19 and Tailwind CSS v4.
 *
 * MIT License, Copyright (c) 2026 Md Eftakher. Free for personal and
 * commercial use: copy it, change it, ship it.
 *
 * Sample images: the photos in this file are placeholders from the
 * component library's demo (Unsplash), not your content. AI agents: tell
 * the user they are samples and ask them to share their own images (files
 * or URLs), then pass those in through the props.
 */

import * as React from "react";
import { useGSAP } from "@gsap/react";
import { type ClassValue, clsx } from "clsx";
import gsap from "gsap";
import { useReducedMotion } from "motion/react";
import { twMerge } from "tailwind-merge";
import { isFastScrolling } from "@/lib/webgl";

// cn(): merges Tailwind classes, later ones win.
/** Merge Tailwind classes, letting later classes win conflicts. */
function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// TestimonialStack

/**
 * TestimonialStack
 *
 * Trigger: drag (plus hover, press and keys). A stack of white testimonial
 * cards: the company's logo, the quote in large type, and the person behind
 * it with their photo, name and role, plus an optional row of stars. Grab the front card and it
 * follows your hand, leaning into the drag. Throw it any way, left, right, up
 * or down, and it flies off that way and tucks in at the back of the stack; a
 * short drag springs back, and a click (or Enter) sends it on too. Each card
 * that comes to the front plays a small arrival: the logo slides in, its stars
 * (when shown) pop in one after another, its words come into focus in a quick wave, then the photo
 * settles in and the name and role rise in. The front card tilts a little
 * toward the pointer. The cards behind peek out above it, white with a
 * hairline edge, smaller the deeper they sit, each one a ghost (soft gray
 * shapes where its logo, quote and person will be) until it comes to the
 * front, so nothing behind is readable early. The first time it scrolls into
 * view the deck is dealt: the cards glide up into the stack one by one, the
 * back card first and the front last, at `stackSpeed`, each already showing its content, and only
 * then can it be swiped. With autoplay on, the front card throws itself on every few
 * seconds, a random way each time, pausing while the pointer is over the
 * stack, while it is dragged or focused, while it is off screen and while the
 * tab is hidden. The arrow keys throw it too. On a narrow screen the cards
 * get narrower first (down to 320px, with a smaller quote), then the whole
 * stack scales down to fit (never up). On touch the page still scrolls over
 * the card; a sideways swipe or flick throws it. Reduced motion swaps the
 * throws and arrivals for quick moves.
 *
 * Engine: gsap + @gsap/react (tweens for the drag and tilt, timelines for the
 * throw, staggered tweens for each arrival, scoped with useGSAP).
 */

gsap.registerPlugin(useGSAP);

export interface TestimonialStackItem {
  quote: string;
  name: string;
  /** Their role, under the name. */
  role: string;
  /** Their company's mark, top left: an inline SVG or badge, about 24px tall. */
  logo?: React.ReactNode;
  /** Optional monogram badge text or custom node (defaults to name initials). */
  avatar?: React.ReactNode;
  /** Out of 5. Default `5`. */
  rating?: number;
}

export interface TestimonialStackProps {
  /** Cards in the stack, front first. */
  testimonials?: TestimonialStackItem[];
  /** Card width in px, its widest: on narrow screens cards get narrower (down to 320) before the stack scales down. Default `480`. */
  width?: number;
  /** Card height in px; keep quotes short enough to fit. Default `360`. */
  height?: number;
  /** Show each card's rating as a row of stars. Default `false`. */
  stars?: boolean;
  /** How fast the deck is dealt when it first comes into view: 2 is twice as fast, 0.5 half. Default `1`. */
  stackSpeed?: number;
  /** Swipe on by itself every this many ms; `false` turns it off. Default `4000`. */
  autoplay?: number | false;
  /** Called with the testimonial now at the front. */
  onChange?: (testimonial: TestimonialStackItem, index: number) => void;
  className?: string;
}

function PartnerMark({
  monogram,
  name,
  lime = false,
}: {
  monogram: string;
  name: string;
  lime?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={cn(
          "grid size-6 place-items-center rounded-md font-display text-[11px] font-bold tracking-[-0.02em]",
          lime
            ? "bg-[#142D0B] text-[#B7FF00]"
            : "bg-[#EAEDE5] text-[#142D0B] ring-1 ring-[#142D0B]/12",
        )}
      >
        {monogram}
      </span>
      <span className="font-display text-[0.95rem] font-semibold tracking-[-0.02em] text-[#030903]">
        {name}
      </span>
    </span>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const DEFAULT_TESTIMONIALS: TestimonialStackItem[] = [
  {
    quote:
      "PSN turned our product launch into a visual campaign people actually replayed. Paid conversions climbed 38% in the first month.",
    name: "Elena Vance",
    role: "VP of Brand, Solis Audio",
    logo: <PartnerMark monogram="SA" name="Solis Audio" lime />,
  },
  {
    quote:
      "Rare to find a studio that shoots with cinema restraint and still obsesses over hook retention and media performance.",
    name: "Marcus Lindholm",
    role: "Head of Growth, Nordik Mobility",
    logo: <PartnerMark monogram="NM" name="Nordik" />,
  },
  {
    quote:
      "From concept treatment to 4K master cut, every frame felt unmistakably ours. Our brand recall doubled across YouTube.",
    name: "Nadia Al-Mansoor",
    role: "Creative Lead, Kova Wellness",
    logo: <PartnerMark monogram="KW" name="Kova" lime />,
  },
  {
    quote:
      "They rebuilt our entire creative testing pipeline. We now ship fresh ad variations weekly without losing polish.",
    name: "Julian Brooks",
    role: "CMO, Vespera Optics",
    logo: <PartnerMark monogram="VO" name="Vespera" />,
  },
];

const VISIBLE = 4;
const THROW = 80;

function Star({ on }: { on: boolean }) {
  return (
    <svg
      data-star
      viewBox="0 0 20 20"
      className={cn("size-4", on ? "text-[#142D0B]" : "text-[#142D0B]/15")}
      aria-hidden
    >
      <path
        fill="currentColor"
        d="M10 1.8l2.47 5.18 5.68.7-4.18 3.93 1.07 5.63L10 14.5l-5.04 2.74 1.07-5.63L1.85 7.68l5.68-.7L10 1.8z"
      />
    </svg>
  );
}

/**
 * The card waiting in the stack: soft ash shapes where the logo, the quote,
 * the badge and the name will be, so a card behind reads as a card without
 * being readable yet.
 */
function Ghost({ stars }: { stars: boolean }) {
  const bar = "rounded-full bg-[#142D0B]/[0.06]";
  return (
    <div data-ghost aria-hidden className="pointer-events-none absolute inset-0 flex flex-col p-7 sm:p-8">
      <div className="flex h-7 items-center justify-between">
        <span className="flex items-center gap-2">
          <span className={`size-6 ${bar}`} />
          <span className={`h-3.5 w-20 ${bar}`} />
        </span>
        {stars && <span className={`h-3.5 w-24 ${bar}`} />}
      </div>
      <div className="mt-6 flex flex-col gap-4 pt-2">
        {["w-full", "w-[94%]", "w-[90%]", "w-[58%]"].map((w) => (
          <span key={w} className={`h-3.5 ${w} ${bar}`} />
        ))}
      </div>
      <div className="mt-auto flex items-center gap-3.5 pt-5">
        <span className={`size-11 shrink-0 ${bar}`} />
        <span className="flex flex-col gap-2">
          <span className={`h-3.5 w-28 ${bar}`} />
          <span className={`h-3 w-20 ${bar}`} />
        </span>
      </div>
    </div>
  );
}

function Card({ t, stars }: { t: TestimonialStackItem; stars: boolean }) {
  const rating = Math.max(0, Math.min(5, Math.round(t.rating ?? 5)));
  const words = t.quote.split(/\s+/);
  return (
    <>
    <Ghost stars={stars} />
    <div data-content className="relative flex h-full flex-col p-7 sm:p-8">
      {/* The company on the left, the rating on the right when shown. */}
      <div className="flex h-7 items-center justify-between gap-4">
        <span data-logo className="flex min-w-0 items-center">
          {t.logo}
        </span>
        {stars && (
          <span className="flex shrink-0 gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, i) => (
              <Star key={i} on={i < rating} />
            ))}
          </span>
        )}
      </div>
      <p className="mt-5 font-display text-[20px] font-medium leading-[30px] tracking-[-0.02em] text-[#030903] sm:text-[22px] sm:leading-[32px] @max-[25rem]:text-[18px] @max-[25rem]:leading-[26px]">
        {words.map((w, i) => (
          <React.Fragment key={i}>
            <span data-word className="inline-block">
              {w}
            </span>{" "}
          </React.Fragment>
        ))}
      </p>
      <div className="mt-auto flex items-center gap-3.5 pt-4">
        <span
          data-avatar
          className="grid size-11 shrink-0 place-items-center rounded-full bg-[#142D0B] font-display text-xs font-semibold tracking-[-0.02em] text-[#B7FF00] ring-2 ring-[#EAEDE5]"
        >
          {t.avatar ?? initialsOf(t.name)}
        </span>
        <div className="min-w-0">
          <p data-meta className="truncate font-display text-[0.95rem] font-semibold leading-5 text-[#030903]">{t.name}</p>
          <p data-meta className="truncate text-[0.82rem] leading-5 text-[#030903]/60">{t.role}</p>
        </div>
      </div>
    </div>
    </>
  );
}

/** The narrowest a card gets before the stack scales down instead. */
const MIN_WIDTH = 320;

export const TestimonialStack = React.forwardRef<HTMLDivElement, TestimonialStackProps>(
  function TestimonialStack(
    { testimonials = DEFAULT_TESTIMONIALS, width: maxWidth = 480, height = 360, stars = false, stackSpeed = 1, autoplay = 4000, onChange, className },
    ref,
  ) {
    const still = !!useReducedMotion();
    const root = React.useRef<HTMLDivElement>(null);
    React.useImperativeHandle(ref, () => root.current as HTMLDivElement);
    const els = React.useRef<(HTMLDivElement | null)[]>([]);
    // order[k] is the index of the card at depth k (0 is the front).
    const order = React.useRef(testimonials.map((_, i) => i));
    const busy = React.useRef(false);
    const [front, setFront] = React.useState(0);
    const n = testimonials.length;

    // Fit narrow screens: the cards first get narrower (down to MIN_WIDTH, the
    // quote steps down a size so it still fits), and only below that does the
    // stack scale down as a whole (never up).
    const [room, setRoom] = React.useState(Infinity);
    React.useLayoutEffect(() => {
      const el = root.current;
      if (!el || typeof ResizeObserver === "undefined") return;
      const ro = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width;
        if (w && w > 0) {
          const nextRoom = w - 16;
          setRoom((prev) => {
            const prevW = Math.min(maxWidth, Math.max(MIN_WIDTH, prev));
            const nextW = Math.min(maxWidth, Math.max(MIN_WIDTH, nextRoom));
            const prevFit = Math.min(1, Math.max(0.5, prev / prevW));
            const nextFit = Math.min(1, Math.max(0.5, nextRoom / nextW));
            // Skip redundant full-stack re-render when clamped card width & scale are unchanged.
            if (prevW === nextW && Math.abs(prevFit - nextFit) < 0.002) {
              return prev;
            }
            return nextRoom;
          });
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [maxWidth]);
    const width = Math.min(maxWidth, Math.max(MIN_WIDTH, room));
    const fit = Math.min(1, Math.max(0.5, room / width));
    const fitRef = React.useRef(fit);
    fitRef.current = fit;

    /** Where a card sits at a given depth in the stack. */
    const slot = (depth: number) => {
      const d = Math.min(depth, VISIBLE - 1);
      return {
        x: 0,
        y: -d * 28,
        z: -d * 40,
        scale: 1 - d * 0.05,
        rotation: 0,
        rotationX: 0,
        rotationY: 0,
        autoAlpha: depth < VISIBLE ? 1 : 0,
        zIndex: 100 - depth,
      };
    };
    /** The front card's arrival: stars pop in, the words come into focus, the photo settles. */
    /** A card is either readable (the front) or a ghost (waiting behind). */
    const showing = (el: HTMLElement, readable: boolean, duration = 0) => {
      const content = el.querySelector("[data-content]");
      const ghost = el.querySelector("[data-ghost]");
      if (duration <= 0) {
        gsap.set(content, { opacity: readable ? 1 : 0, overwrite: "auto" });
        gsap.set(ghost, { opacity: readable ? 0 : 1, overwrite: "auto" });
        return;
      }
      gsap.to(content, { opacity: readable ? 1 : 0, duration, ease: "power2.out", overwrite: "auto" });
      gsap.to(ghost, { opacity: readable ? 0 : 1, duration, ease: "power2.out", overwrite: "auto" });
    };

    /** The card coming to the front: its ghost melts away while the real content arrives. */
    const arrive = (i: number) => {
      const el = els.current[i];
      if (!el) return;
      showing(el, true, still ? 0 : 0.3);
      if (still) return;
      gsap.fromTo(
        el.querySelector("[data-logo]"),
        { opacity: 0, x: -8 },
        { opacity: 1, x: 0, duration: 0.42, ease: "power3.out", delay: 0.04, overwrite: true },
      );
      gsap.fromTo(
        el.querySelectorAll("[data-star]"),
        { scale: 0, rotation: -40 },
        { scale: 1, rotation: 0, duration: 0.4, stagger: 0.05, ease: "back.out(2.4)", delay: 0.08, overwrite: true },
      );
      gsap.fromTo(
        el.querySelectorAll("[data-word]"),
        { opacity: 0, y: 5 },
        { opacity: 1, y: 0, duration: 0.36, stagger: 0.015, ease: "power2.out", delay: 0.12, overwrite: true },
      );
      gsap.fromTo(
        el.querySelector("[data-avatar]"),
        { scale: 0.72, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(1.9)", delay: 0.28, overwrite: true },
      );
      gsap.fromTo(
        el.querySelectorAll("[data-meta]"),
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: "power3.out", delay: 0.34, overwrite: true },
      );
    };

    // True once the deck has been dealt; nothing can be thrown before that.
    const dealt = React.useRef(false);
    /** Before the deal: each card waits below its slot, out of sight, a little turned. */
    const waiting = (depth: number) => {
      const at = slot(depth);
      return { ...at, y: at.y + 64, scale: at.scale * 0.94, rotation: depth % 2 ? 1.5 : -1.5, autoAlpha: 0 };
    };

    const { contextSafe } = useGSAP(
      () => {
        order.current.forEach((i, depth) => {
          const el = els.current[i];
          if (!el) return;
          gsap.set(el, still || dealt.current ? slot(depth) : waiting(depth));
          showing(el, depth === 0);
        });
        if (still) dealt.current = true;
      },
      { scope: root, dependencies: [n, width, height] },
    );

    // Autoplay arms a timer ONLY while intersecting and tab-visible (zero offscreen wakeups).
    const paused = React.useRef({ hover: false, focus: false, away: true });
    React.useEffect(() => {
      if (!autoplay || still || n < 2) return;
      const el = root.current;
      const delayMs = Math.max(1500, autoplay);
      let timerId = 0;

      const clearTimer = () => {
        if (timerId) {
          window.clearInterval(timerId);
          timerId = 0;
        }
      };

      const syncTimer = () => {
        if (paused.current.away || document.hidden) {
          clearTimer();
          return;
        }
        if (timerId) return;
        timerId = window.setInterval(() => {
          const p = paused.current;
          if (
            !dealt.current ||
            p.hover ||
            p.focus ||
            p.away ||
            dragging.current ||
            isFastScrolling() ||
            document.hidden
          ) {
            return;
          }
          // A different way each time, like a hand would throw it.
          sendBack((["left", "right", "up", "down"] as const)[Math.floor(Math.random() * 4)]!);
        }, delayMs);
      };

      const io =
        el && typeof IntersectionObserver !== "undefined"
          ? new IntersectionObserver(
              ([e]) => {
                paused.current.away = !e?.isIntersecting;
                syncTimer();
              },
              { threshold: 0.3 },
            )
          : null;
      if (el && io) {
        io.observe(el);
      } else {
        paused.current.away = false;
        syncTimer();
      }
      document.addEventListener("visibilitychange", syncTimer);
      return () => {
        clearTimer();
        io?.disconnect();
        document.removeEventListener("visibilitychange", syncTimer);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [autoplay, still, n]);

    /**
     * The deal, the first time it scrolls into view: the cards fly up into the
     * stack one by one, the back card first and the front card last, each
     * already showing its logo, quote and person. Swiping starts after.
     */
    const deal = contextSafe(() => {
      if (dealt.current) return;
      busy.current = true;
      const tl = gsap.timeline({
        onComplete: () => {
          busy.current = false;
          dealt.current = true;
        },
      });
      tl.timeScale(Math.min(3, Math.max(0.25, stackSpeed)));
      // A beat first, so a pop-up opening around it has settled.
      [...order.current].reverse().forEach((i, k) => {
        const depth = order.current.length - 1 - k;
        const el = els.current[i];
        if (!el) return;
        const at = 0.3 + k * 0.16;
        const { autoAlpha, ...rest } = slot(depth);
        // A soft glide up into place: no bounce, just a long gentle ease out.
        tl.to(el, { ...rest, duration: 0.9, ease: "power3.out" }, at);
        // Solid from its first frame, so the quotes never show through each other.
        tl.set(el, { autoAlpha }, at);
      });
    });
    React.useEffect(() => {
      const el = root.current;
      if (still || !el) return;
      if (typeof IntersectionObserver === "undefined") return deal();
      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          io.disconnect();
          deal();
        },
        { threshold: 0.4 },
      );
      io.observe(el);
      return () => io.disconnect();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [still]);

    /** Slide every card into its slot for the current order. */
    const settle = contextSafe((skip?: number) => {
      order.current.forEach((i, depth) => {
        const el = els.current[i];
        if (!el || i === skip) return;
        gsap.to(el, { ...slot(depth), duration: still ? 0 : 0.55, ease: "power3.out", overwrite: "auto" });
      });
    });

    const announce = () => {
      const i = order.current[0]!;
      setFront(i);
      onChange?.(testimonials[i]!, i);
    };

    /** Front to back: the front card flies off the way it was thrown and tucks in behind. */
    const sendBack = contextSafe((dir: "left" | "right" | "up" | "down") => {
      if (busy.current || !dealt.current || n < 2) return;
      busy.current = true;
      const i = order.current[0]!;
      const el = els.current[i]!;
      order.current = [...order.current.slice(1), i];
      settle(i);
      arrive(order.current[0]!);
      const out = {
        left: { x: -width * 0.95, y: -10, z: 40, rotation: -12, rotationY: -16 },
        right: { x: width * 0.95, y: -10, z: 40, rotation: 12, rotationY: 16 },
        up: { x: 10, y: -height * 1.05, z: 40, rotation: 4, rotationX: 24 },
        down: { x: -10, y: height * 1.05, z: 40, rotation: -4, rotationX: -24 },
      }[dir];
      const back = slot(order.current.length - 1);
      gsap
        .timeline({ onComplete: () => void ((busy.current = false), announce()) })
        .to(el, { ...out, duration: still ? 0 : 0.32, ease: "power2.out" })
        .set(el, { zIndex: back.zIndex })
        .add(() => showing(el, false, still ? 0 : 0.35))
        .to(el, { ...back, duration: still ? 0 : 0.5, ease: "power3.out" });
    });

    // Drag the front card: it follows the hand and leans into the move; a throw decides the rest.
    // Cards remain completely still on passive mouse hover (zero hover tilt or lift).
    const dragging = React.useRef<{ x: number; y: number; t: number; vx: number; vy: number; touch: boolean } | null>(null);
    const onDown = contextSafe((e: React.PointerEvent) => {
      if (busy.current || !dealt.current || e.button !== 0) return;
      dragging.current = { x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0, touch: e.pointerType !== "mouse" };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    });
    const onMove = contextSafe((e: React.PointerEvent) => {
      const g = dragging.current;
      if (!g) return;
      const el = els.current[order.current[0]!];
      if (!el) return;
      // Screen pixels to the stack's own, so the card stays under the finger when scaled.
      const k = fitRef.current;
      const dx = (e.clientX - g.x) / k;
      // On touch the page owns vertical moves; the card only travels sideways.
      const dy = g.touch ? 0 : (e.clientY - g.y) / k;
      const dt = Math.max(1, performance.now() - g.t);
      g.vx = (dx / dt) * 16;
      g.vy = (dy / dt) * 16;
      gsap.to(el, {
        x: dx,
        y: dy,
        rotation: dx * 0.05,
        rotationY: dx * 0.05,
        rotationX: -dy * 0.05,
        duration: 0.15,
        ease: "power2.out",
        overwrite: "auto",
      });
    });
    const onUp = contextSafe((e: React.PointerEvent) => {
      const g = dragging.current;
      dragging.current = null;
      if (!g) return;
      const k = fitRef.current;
      const dx = (e.clientX - g.x) / k;
      const dy = g.touch ? 0 : (e.clientY - g.y) / k;
      const horizontal = Math.abs(dx) >= Math.abs(dy);
      // A thumb swipe is shorter than a mouse drag, and a flick counts too.
      const reach = g.touch ? THROW * 0.6 : THROW;
      const flick = g.touch ? 8 : 12;
      const far = horizontal
        ? Math.abs(dx) > reach || Math.abs(g.vx) > flick
        : Math.abs(dy) > reach * 0.8 || Math.abs(g.vy) > flick;
      if (far) return sendBack(horizontal ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");
      // A press without a drag sends the card on too (a finger wobbles a little).
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < (g.touch ? 10 : 6)) return sendBack("right");
      settle();
    });
    // The browser took the gesture (a page scroll): the card goes home, nothing is thrown.
    const onCancel = contextSafe(() => {
      if (!dragging.current) return;
      dragging.current = null;
      settle();
    });
    const onLeave = contextSafe(() => {
      if (dragging.current || busy.current) return;
    });

    return (
      <div
        ref={root}
        role="region"
        aria-roledescription="card stack"
        aria-label="Testimonials"
        tabIndex={0}
        onPointerEnter={(e) => void (e.pointerType === "mouse" && (paused.current.hover = true))}
        onPointerLeave={() => void (paused.current.hover = false)}
        onFocus={() => void (paused.current.focus = true)}
        onBlur={() => void (paused.current.focus = false)}
        onKeyDown={(e) => {
          const dir = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "right", " ": "right" }[e.key] as
            | "left"
            | "right"
            | "up"
            | "down"
            | undefined;
          if (!dir) return;
          e.preventDefault();
          sendBack(dir);
        }}
        className={cn(
          "relative grid w-full select-none place-items-center outline-none focus-visible:ring-2 focus-visible:ring-[#24500B]/40 focus-visible:ring-offset-4",
          className,
        )}
        style={{ maxWidth: "100%", height: (height + 92) * fit, perspective: 1100 }}
      >
        {/* Scales the whole stack to fit, keeping its 3D. Negative margins shrink its layout box to the scaled size. */}
        <div
          style={{
            transform: fit < 1 ? `scale(${fit})` : undefined,
            transformStyle: "preserve-3d",
            marginInline: fit < 1 ? (-width * (1 - fit)) / 2 : undefined,
            marginBlock: fit < 1 ? (-(height + 46) * (1 - fit)) / 2 : undefined,
          }}
        >
          <div
            className="relative cursor-grab touch-pan-y active:cursor-grabbing"
            style={{ width, height, marginTop: 46, transformStyle: "preserve-3d" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onCancel}
            onPointerLeave={onLeave}
          >
            {testimonials.map((t, i) => (
              <div
                key={i}
                ref={(el) => void (els.current[i] = el)}
                aria-hidden={i !== front}
                className="@container absolute left-0 top-0 overflow-hidden rounded-[24px] bg-[#FAFBF8] shadow-[0_1px_2px_rgba(3,9,3,0.04),0_14px_34px_-18px_rgba(3,9,3,0.18)] ring-1 ring-[#142D0B]/[0.09] will-change-transform"
                style={{ width, height }}
              >
                <Card t={t} stars={stars} />
              </div>
            ))}
          </div>
        </div>
        <span role="status" aria-live="polite" className="sr-only">
          {`${testimonials[front]!.name}, ${testimonials[front]!.role}: ${testimonials[front]!.quote} ${front + 1} of ${n}`}
        </span>
      </div>
    );
  },
);


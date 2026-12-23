"use client";

import * as React from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { PortfolioItem } from "@/data/portfolio";
import { PortfolioMediaCard } from "./PortfolioMediaCard";

gsap.registerPlugin(useGSAP);

interface PortfolioMarqueeRowProps {
  items: PortfolioItem[];
  direction?: "left" | "right";
  /** Full seamless loop cycle duration in seconds. */
  duration?: number;
  /** Editorial row height Tailwind classes. */
  heightClassName?: string;
  rowIndex: number;
}

/**
 * Seamless GSAP-driven continuous horizontal media strip.
 * - Uses two identical contiguous groups with matching padding/gap (`xPercent: 0 <-> -50`)
 *   so there are zero visible loop resets and zero duplicated-media gaps.
 * - Gently slows down on pointer hover for effortless viewing.
 * - Automatically pauses when scrolled out of the viewport.
 * - Respects `prefers-reduced-motion` with a clean scrollable strip fallback.
 */
export function PortfolioMarqueeRow({
  items,
  direction = "left",
  duration = 44,
  heightClassName = "h-[215px] sm:h-[255px] lg:h-[285px]",
  rowIndex,
}: PortfolioMarqueeRowProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const trackRef = React.useRef<HTMLDivElement>(null);
  const tweenRef = React.useRef<gsap.core.Tween | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const container = containerRef.current;
        const track = trackRef.current;
        if (!container || !track || items.length === 0) return;

        const fromX = direction === "left" ? 0 : -50;
        const toX = direction === "left" ? -50 : 0;

        const tween = gsap.fromTo(
          track,
          { xPercent: fromX },
          {
            xPercent: toX,
            duration,
            ease: "none",
            repeat: -1,
            force3D: true,
          },
        );
        tweenRef.current = tween;

        // Pause loop off-screen or in hidden tabs for lean CPU/GPU usage
        let inView = false;
        const syncPlayback = () => {
          if (inView && !document.hidden) {
            track.style.willChange = "transform";
            tween.play();
          } else {
            tween.pause();
            track.style.willChange = "auto";
          }
        };

        const io = new IntersectionObserver(
          ([entry]) => {
            inView = !!entry?.isIntersecting;
            syncPlayback();
          },
          { threshold: 0.02 },
        );
        io.observe(container);
        document.addEventListener("visibilitychange", syncPlayback);

        return () => {
          io.disconnect();
          document.removeEventListener("visibilitychange", syncPlayback);
          track.style.willChange = "auto";
          tween.kill();
          tweenRef.current = null;
        };
      });

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [direction, duration, items.length] },
  );

  const handlePointerEnter = () => {
    const tw = tweenRef.current;
    if (tw) {
      gsap.to(tw, { timeScale: 0.2, duration: 0.55, ease: "power2.out", overwrite: "auto" });
    }
  };

  const handlePointerLeave = () => {
    const tw = tweenRef.current;
    if (tw) {
      gsap.to(tw, { timeScale: 1, duration: 0.65, ease: "power2.out", overwrite: "auto" });
    }
  };

  if (items.length === 0) return null;

  return (
    <div
      ref={containerRef}
      data-marquee-row={rowIndex}
      data-direction={direction}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className="relative w-full overflow-hidden motion-reduce:overflow-x-auto"
    >
      {/* Lightweight edge fades replacing alpha mask-image over translating videos */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-[4%] min-w-5 bg-gradient-to-r from-[#F4F5F0] to-transparent motion-reduce:hidden"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-[4%] min-w-5 bg-gradient-to-l from-[#F4F5F0] to-transparent motion-reduce:hidden"
      />

      <div
        ref={trackRef}
        data-marquee-track
        className={`flex w-max flex-nowrap items-stretch ${heightClassName}`}
      >
        {/* Primary contiguous media group */}
        <div className="flex h-full shrink-0 items-stretch gap-3.5 pr-3.5 sm:gap-5 sm:pr-5">
          {items.map((item) => (
            <PortfolioMediaCard key={item.id} item={item} />
          ))}
        </div>

        {/* Exact duplicate group for mathematically seamless 50% loop (hidden under reduced motion) */}
        <div
          aria-hidden="true"
          className="flex h-full shrink-0 items-stretch gap-3.5 pr-3.5 sm:gap-5 sm:pr-5 motion-reduce:hidden"
        >
          {items.map((item) => (
            <PortfolioMediaCard
              key={`${item.id}-dup`}
              item={item}
              decorative
            />
          ))}
        </div>
      </div>
    </div>
  );
}

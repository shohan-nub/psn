"use client";

/**
 * TestimonialMarqueeSection — Three-lane alternating infinite review marquee
 * immediately following the cinematic fullscreen video section.
 *
 * Built on Motion Brew's testimonial card anatomy (`AvatarTestimonial` /
 * `TestimonialStack`) and endless loop lane architecture (`PrismCarousel`),
 * styled seamlessly in PSN Studio's warm off-white light theme (`#F4F5F0`)
 * with GPU-composited CSS `translate3d` tracks for zero React re-renders.
 */

import * as React from "react";
import { useHydratedReducedMotion } from "@/lib/motion";
import {
  testimonialRows,
  type StudioTestimonial,
} from "@/data/testimonials";
import { TestimonialMarqueeCard } from "@/components/ui/TestimonialMarqueeCard";
import "./TestimonialMarqueeSection.css";

interface MarqueeLaneConfig {
  id: string;
  direction: "rtl" | "ltr";
  /** Loop cycle duration in seconds — varied across lanes for visual depth. */
  durationSec: number;
  /** Negative start offset in seconds — staggers card alignments naturally. */
  delaySec: number;
  tone: "primary" | "elevated";
}

const LANE_CONFIGS: readonly [
  MarqueeLaneConfig,
  MarqueeLaneConfig,
  MarqueeLaneConfig,
] = [
  {
    id: "lane-1",
    direction: "rtl",
    durationSec: 54,
    delaySec: -9,
    tone: "primary",
  },
  {
    id: "lane-2",
    direction: "ltr",
    durationSec: 64,
    delaySec: -27,
    tone: "elevated",
  },
  {
    id: "lane-3",
    direction: "rtl",
    durationSec: 46,
    delaySec: -33,
    tone: "primary",
  },
];

export interface TestimonialMarqueeSectionProps {
  /** Optional 3-row override for future CMS / Admin Panel review injection. */
  rows?: readonly [
    readonly StudioTestimonial[],
    readonly StudioTestimonial[],
    readonly StudioTestimonial[],
  ];
}

export function TestimonialMarqueeSection({
  rows = testimonialRows,
}: TestimonialMarqueeSectionProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const reducedMotion = useHydratedReducedMotion();

  // Toggle compositor playback directly via data attribute (zero React re-renders)
  // so Hero, Portfolio Showcase, and CinematicVideoSection run with zero interference.
  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (reducedMotion) {
      el.dataset.marqueeActive = "false";
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      el.dataset.marqueeActive = "true";
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        el.dataset.marqueeActive = intersecting ? "true" : "false";
      },
      { rootMargin: "260px 0px", threshold: 0.01 },
    );

    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <section
      id="reviews"
      ref={sectionRef}
      aria-labelledby="words-that-move-us-heading"
      data-marquee-section
      data-marquee-active="false"
      className="relative w-full overflow-x-clip bg-[#F4F5F0] py-20 text-[#142018] sm:py-24 lg:py-28"
    >
      {/* Restrained editorial heading on clean off-white canvas */}
      <div className="relative z-10 mx-auto max-w-[1460px] px-4 text-center sm:px-6 lg:px-10 xl:px-14">
        <p className="inline-flex items-center gap-2 font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#5C665E]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#142018]/18"
          />
          Client Notes
        </p>
        <h2
          id="words-that-move-us-heading"
          className="mt-2.5 font-display text-[1.75rem] font-semibold leading-[1.08] tracking-[-0.032em] text-[#142018] sm:text-[2.1rem] lg:text-[2.35rem]"
        >
          Words That{" "}
          <span className="font-serif font-medium italic tracking-[-0.015em] text-[#24500B]">
            Move Us
          </span>
        </h2>
      </div>

      {/* Three full-width alternating horizontal marquee lanes */}
      <div className="relative mt-11 flex w-full flex-col gap-4 sm:mt-14 sm:gap-5 lg:gap-6">
        {/* Soft off-white edge melts matching the #F4F5F0 page canvas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#F4F5F0] via-[#F4F5F0]/80 to-transparent sm:w-20 lg:w-32"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#F4F5F0] via-[#F4F5F0]/80 to-transparent sm:w-20 lg:w-32"
        />

        {LANE_CONFIGS.map((lane, laneIdx) => {
          const laneItems = rows[laneIdx] ?? [];
          return (
            <div
              key={lane.id}
              data-marquee-lane={laneIdx + 1}
              data-marquee-dir={lane.direction}
              className="relative w-full overflow-hidden"
            >
              <div
                data-marquee-track={laneIdx + 1}
                data-marquee-direction={lane.direction}
                className="psn-marquee-track flex w-max"
                style={
                  reducedMotion
                    ? undefined
                    : {
                        animationDuration: `${lane.durationSec}s`,
                        animationDelay: `${lane.delaySec}s`,
                      }
                }
              >
                {/* Primary sequence (matching gap + trailing padding guarantees exact 50% seamless wrap) */}
                <div className="flex shrink-0 items-stretch gap-4 pr-4 sm:gap-5 sm:pr-5">
                  {laneItems.map((item) => (
                    <TestimonialMarqueeCard
                      key={item.id}
                      item={item}
                      tone={lane.tone}
                    />
                  ))}
                </div>

                {/* Single duplicate sequence for seamless loop (hidden from AT and hidden under reduced motion) */}
                <div
                  aria-hidden="true"
                  data-marquee-duplicate="true"
                  className="flex shrink-0 items-stretch gap-4 pr-4 sm:gap-5 sm:pr-5"
                >
                  {laneItems.map((item) => (
                    <TestimonialMarqueeCard
                      key={`${item.id}-dup`}
                      item={item}
                      tone={lane.tone}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

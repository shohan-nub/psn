"use client";

/**
 * TestimonialMarqueeSection — Three-lane alternating infinite review marquee
 * driven live by MariaDB testimonials (`cms-testimonials` cache tag).
 *
 * Directions remain strictly alternating:
 *   Row 1: Right → Left (`rtl`)
 *   Row 2: Left → Right (`ltr`)
 *   Row 3: Right → Left (`rtl`)
 *
 * Uses GPU-composited CSS `translate3d` tracks paused offscreen via
 * IntersectionObserver, tiles small sets strictly in rendered DOM (never
 * creating duplicate DB records), and respects `prefers-reduced-motion`.
 */

import * as React from "react";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { useHydratedReducedMotion } from "@/lib/motion";
import type {
  PublicTestimonial,
  PublicTestimonialRows,
} from "@/lib/testimonials";
import { TestimonialMarqueeCard } from "@/components/ui/TestimonialMarqueeCard";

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
    durationSec: 58,
    delaySec: -8,
    tone: "primary",
  },
  {
    id: "lane-2",
    direction: "ltr",
    durationSec: 68,
    delaySec: -26,
    tone: "elevated",
  },
  {
    id: "lane-3",
    direction: "rtl",
    durationSec: 50,
    delaySec: -34,
    tone: "primary",
  },
];

const MIN_SEQUENCE_CARDS = 6;

function buildSeamlessLaneSequence(
  items: readonly PublicTestimonial[],
): Array<{ item: PublicTestimonial; tileIndex: number; key: string }> {
  if (items.length === 0) return [];
  const repeats = Math.max(1, Math.ceil(MIN_SEQUENCE_CARDS / items.length));
  const out: Array<{ item: PublicTestimonial; tileIndex: number; key: string }> =
    [];
  for (let rep = 0; rep < repeats; rep += 1) {
    for (const item of items) {
      out.push({
        item,
        tileIndex: rep,
        key: `${item.id}-t${rep}`,
      });
    }
  }
  return out;
}

function rotateArray<T>(list: readonly T[], offset: number): T[] {
  if (list.length <= 1) return [...list];
  const shift = ((offset % list.length) + list.length) % list.length;
  return [...list.slice(shift), ...list.slice(0, shift)];
}

export interface TestimonialMarqueeSectionProps {
  /** Published testimonials distributed across the 3 marquee rows from MariaDB. */
  rows: PublicTestimonialRows;
  /** Total published count from MariaDB. */
  totalPublished: number;
  /** Retained for backward compatibility with optional review badge slot. */
  badgeImage?: ResolvedSlotMedia | null;
}

export function TestimonialMarqueeSection({
  rows,
  totalPublished,
}: TestimonialMarqueeSectionProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const reducedMotion = useHydratedReducedMotion();
  const [isActive, setIsActive] = React.useState(false);
  const [hasEntered, setHasEntered] = React.useState(false);

  React.useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (reducedMotion) {
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      const id = window.requestAnimationFrame(() => {
        setIsActive(true);
        setHasEntered(true);
      });
      return () => window.cancelAnimationFrame(id);
    }

    const io = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        React.startTransition(() => {
          setIsActive(intersecting);
          if (intersecting) {
            setHasEntered(true);
          }
        });
      },
      { rootMargin: "420px 0px", threshold: 0.01 },
    );

    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  const combinedPublished = React.useMemo(
    () => [...rows[0], ...rows[1], ...rows[2]],
    [rows],
  );

  // If all testimonials are hidden in Admin, keep the public page clean with zero empty lanes
  if (totalPublished === 0 || combinedPublished.length === 0) {
    return null;
  }

  return (
    <section
      id="reviews"
      ref={sectionRef}
      aria-labelledby="words-that-move-us-heading"
      data-marquee-section
      data-marquee-active={isActive && !reducedMotion ? "true" : "false"}
      data-published-count={totalPublished}
      className="relative w-full overflow-x-clip bg-[#F4F5F0] py-20 text-[#071607] sm:py-24 lg:py-28"
    >
      {/* Editorial section header */}
      <div className="relative z-10 mx-auto max-w-[1460px] px-4 text-center sm:px-6 lg:px-10 xl:px-14">
        <p className="inline-flex items-center gap-2 font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#5C665E]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/20"
          />
          Client Perspectives
        </p>
        <h2
          id="words-that-move-us-heading"
          className="mt-2.5 font-display text-[1.75rem] font-semibold leading-[1.08] tracking-[-0.032em] text-[#071607] sm:text-[2.15rem] lg:text-[2.45rem]"
        >
          Words That{" "}
          <span className="font-serif font-medium italic tracking-[-0.015em] text-[#24500B]">
            Move Us
          </span>
        </h2>
      </div>

      {/* Three full-width alternating horizontal marquee lanes */}
      <div className="relative mt-11 flex w-full flex-col gap-4 sm:mt-14 sm:gap-5 lg:gap-6">
        {/* Soft edge melts into #F4F5F0 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#F4F5F0] via-[#F4F5F0]/80 to-transparent sm:w-20 lg:w-32"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#F4F5F0] via-[#F4F5F0]/80 to-transparent sm:w-20 lg:w-32"
        />

        {LANE_CONFIGS.map((lane, laneIdx) => {
          const explicitLaneItems = rows[laneIdx] ?? [];
          const isFallbackRow = explicitLaneItems.length === 0;
          const laneSource = isFallbackRow
            ? rotateArray(combinedPublished, laneIdx * 2)
            : explicitLaneItems;
          const renderedSequence = hasEntered
            ? buildSeamlessLaneSequence(laneSource)
            : laneSource.map((item) => ({
                item,
                tileIndex: 0,
                key: `${item.id}-t0`,
              }));

          return (
            <div
              key={lane.id}
              data-marquee-lane={laneIdx + 1}
              data-marquee-dir={lane.direction}
              data-marquee-fallback-row={isFallbackRow ? "true" : "false"}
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
                {/* Primary sequence (matching gap + trailing padding ensures exact 50% wrap) */}
                <div className="flex shrink-0 items-stretch gap-4 pr-4 sm:gap-5 sm:pr-5">
                  {renderedSequence.map(({ item, tileIndex, key }) => (
                    <TestimonialMarqueeCard
                      key={key}
                      item={item}
                      tone={lane.tone}
                      isPrimaryPass={tileIndex === 0 && !isFallbackRow}
                      eagerAvatar={hasEntered}
                    />
                  ))}
                </div>

                {/* Duplicate half mounted on approach to viewport so initial SSR DOM stays lean */}
                {hasEntered && (
                  <div
                    aria-hidden="true"
                    data-marquee-duplicate="true"
                    className="flex shrink-0 items-stretch gap-4 pr-4 sm:gap-5 sm:pr-5"
                  >
                    {renderedSequence.map(({ item, key }) => (
                      <TestimonialMarqueeCard
                        key={`${key}-dup`}
                        item={item}
                        tone={lane.tone}
                        isPrimaryPass={false}
                        eagerAvatar={hasEntered}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

"use client";

import * as React from "react";
import { motion, MotionConfig } from "motion/react";
import {
  getPortfolioRows,
  portfolioItems,
  type PortfolioItem,
} from "@/data/portfolio";
import { PortfolioMarqueeRow } from "@/components/portfolio/PortfolioMarqueeRow";
import { PSN_DURATION, PSN_EASE } from "@/lib/motion";

interface PortfolioShowcaseProps {
  /** Optional items prop for future Server Component / Admin API injection. */
  items?: readonly PortfolioItem[];
}

/**
 * Continuous multi-row horizontal cinema portfolio showcase.
 * Renders alternating left/right infinite media rows on the soft ash #F4F5F0
 * surface with mixed aspect ratios, natural photography & live muted video reels.
 */
export function PortfolioShowcase({
  items = portfolioItems,
}: PortfolioShowcaseProps) {
  const [row1, row2, row3] = React.useMemo(
    () => getPortfolioRows(items),
    [items],
  );

  return (
    <MotionConfig reducedMotion="user">
      <section
        id="work"
        aria-labelledby="portfolio-showcase-heading"
        className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-24 pt-12 text-[#030903] sm:pb-28 sm:pt-16 lg:pb-32 lg:pt-20"
      >
        {/* Minimal Editorial Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: PSN_DURATION.card, ease: PSN_EASE }}
          className="mx-auto flex max-w-[1320px] flex-col gap-5 px-4 pb-10 sm:px-6 sm:pb-12 lg:flex-row lg:items-end lg:justify-between lg:px-10 lg:pb-14"
        >
          <div>
            <div className="inline-flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-[#B7FF00] ring-2 ring-[#142D0B]/15"
              />
              <span className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#142D0B]/75">
                Selected Work
              </span>
            </div>
            <h2
              id="portfolio-showcase-heading"
              className="mt-3.5 font-display text-[clamp(1.9rem,4.1vw,3.15rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#030903]"
            >
              Films &amp; Campaigns in{" "}
              <span className="font-serif font-medium italic tracking-[-0.015em] text-[#142D0B]">
                Motion.
              </span>
            </h2>
          </div>

          <p className="font-sans text-[0.78rem] font-medium uppercase tracking-[0.15em] text-[#030903]/52 lg:pb-1.5">
            Brand Films · Commercials · Digital Campaigns
          </p>
        </motion.div>

        {/* Three Continuously Moving Horizontal Media Rows (Alternating Directions & Speeds) */}
        <div className="flex w-full flex-col gap-3.5 sm:gap-5">
          <PortfolioMarqueeRow
            rowIndex={1}
            items={row1}
            direction="left"
            duration={46}
            heightClassName="h-[205px] sm:h-[250px] lg:h-[285px]"
          />
          <PortfolioMarqueeRow
            rowIndex={2}
            items={row2}
            direction="right"
            duration={38}
            heightClassName="h-[225px] sm:h-[275px] lg:h-[315px]"
          />
          <PortfolioMarqueeRow
            rowIndex={3}
            items={row3}
            direction="left"
            duration={52}
            heightClassName="h-[195px] sm:h-[235px] lg:h-[260px]"
          />
        </div>
      </section>
    </MotionConfig>
  );
}

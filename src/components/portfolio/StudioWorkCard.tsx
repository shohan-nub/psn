"use client";

import * as React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import type { PortfolioItem } from "@/data/portfolio";
import { PSN_DURATION, PSN_EASE } from "@/lib/motion";

/**
 * Editorial full-bleed featured project preview card for the `#F4F5F0` iPhone
 * portfolio interface (composition inspired by Motion Brew's `DecayCard`,
 * implemented strictly with `next/image` + `motion/react` crossfade — zero
 * Canvas/WebGL, zero hover tilt, zero dashboard statistics).
 */
export function FeaturedProjectPreview({
  item,
  categoryLabel,
  compact = false,
  still,
}: {
  item?: PortfolioItem;
  categoryLabel: string;
  compact?: boolean;
  still: boolean;
}) {
  if (!item) return null;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[20px] bg-[#071607] ring-1 ring-[#071607]/[0.09] ${
        compact ? "h-[144px]" : "h-[134px] xl:h-[148px]"
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={item.id}
          initial={still ? false : { opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={still ? undefined : { opacity: 0 }}
          transition={{
            duration: still ? 0 : PSN_DURATION.fast,
            ease: PSN_EASE,
          }}
          className="relative size-full"
        >
          {/* Natural full-color project photography — zero green filter or tint */}
          <Image
            src={item.image}
            alt={item.title}
            fill
            sizes="300px"
            quality={80}
            loading="lazy"
            style={{ objectPosition: item.objectPosition ?? "50% 42%" }}
            className="object-cover"
          />

          {/* Subtle bottom-only legibility gradient — keeps upper photograph completely clear */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-[#030903]/85 via-[#030903]/32 to-transparent"
          />

          {/* Small matte category pill in top-left corner */}
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F0]/92 px-2.5 py-1 font-sans text-[0.6rem] font-semibold tracking-[0.04em] text-[#071607]">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/15"
            />
            {categoryLabel}
          </span>

          {/* Crisp project title & client anchored quietly at bottom */}
          <div className="absolute inset-x-0 bottom-0 px-3.5 pb-3 pt-2">
            <p className="truncate font-display text-[0.88rem] font-semibold leading-tight tracking-[-0.02em] text-[#F4F5F0]">
              {item.title}
            </p>
            {item.client && (
              <p className="mt-0.5 truncate font-sans text-[0.66rem] leading-tight text-[#F4F5F0]/72">
                {item.client}
              </p>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

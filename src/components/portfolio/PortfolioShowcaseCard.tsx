"use client";

import * as React from "react";
import Image from "next/image";
import { CmsMediaView } from "@/components/cms/CmsMediaView";
import type {
  PortfolioAspect,
  PortfolioItem,
  PortfolioRadiusVariant,
  PortfolioWidthVariant,
} from "@/data/portfolio";

const ASPECT_CLASSES: Record<PortfolioAspect, string> = {
  portrait: "aspect-[4/5]",
  tall: "aspect-[3/4]",
  square: "aspect-[1/1]",
  landscape: "aspect-[4/3]",
  wide: "aspect-[16/11]",
};

/** Intrinsic dimensions matching each card aspect for zero CLS & Next/Image sizing. */
const ASPECT_DIMENSIONS: Record<PortfolioAspect, { w: number; h: number }> = {
  portrait: { w: 800, h: 1000 },
  tall: { w: 750, h: 1000 },
  square: { w: 800, h: 800 },
  landscape: { w: 800, h: 600 },
  wide: { w: 800, h: 550 },
};

const WIDTH_CLASSES: Record<PortfolioWidthVariant, string> = {
  full: "w-full",
  "inset-right": "w-[92%] ml-auto",
  "inset-left": "w-[92%] mr-auto",
  compact: "w-[86%] mx-auto",
};

const RADIUS_CLASSES: Record<PortfolioRadiusVariant, string> = {
  md: "rounded-[18px] sm:rounded-[20px]",
  lg: "rounded-[22px] sm:rounded-[24px]",
  xl: "rounded-[26px] sm:rounded-[28px]",
};

interface PortfolioShowcaseCardProps {
  item: PortfolioItem;
  /** Disable desktop staggered width offsets on single-column mobile views. */
  compactWidth?: boolean;
  /**
   * When false, renders the exact aspect-locked placeholder frame without
   * mounting `<Image>` or `<CmsMediaView>` so the desktop pin-spacer can be
   * measured during idle time with zero early media network/decode overhead.
   */
  renderMedia?: boolean;
}

/**
 * Clean, media-first portfolio preview card using Next.js Image optimization
 * with explicit aspect dimensions, responsive `sizes`, modern AVIF/WebP delivery,
 * lazy loading, and whisper-quiet hover metadata.
 */
export function PortfolioShowcaseCard({
  item,
  compactWidth = false,
  renderMedia = true,
}: PortfolioShowcaseCardProps) {
  const aspectClass = ASPECT_CLASSES[item.aspect];
  const dims = ASPECT_DIMENSIONS[item.aspect];
  const widthClass = compactWidth
    ? "w-full"
    : WIDTH_CLASSES[item.widthVariant ?? "full"];
  const radiusClass = RADIUS_CLASSES[item.radiusVariant ?? "lg"];

  const effectiveKind = item.cmsMedia?.kind ?? item.mediaType;

  return (
    <article
      data-work-card
      data-work-id={item.id}
      data-work-category={item.category}
      data-media-type={effectiveKind}
      className={`group relative overflow-hidden bg-[#0E1E0E] shadow-[0_18px_40px_-22px_rgba(0,0,0,0.68)] ring-1 ring-[#F7F9F4]/[0.07] [contain:layout_paint] ${aspectClass} ${widthClass} ${radiusClass}`}
    >
      {!renderMedia ? null : item.cmsMedia ? (
        <CmsMediaView
          media={item.cmsMedia}
          alt={item.title}
          objectPosition={item.objectPosition ?? "50% 50%"}
          fallbackImageSrc={item.image}
          loading="lazy"
          data-cms-slot={`selected_work.${item.cmsMedia.slotKey}`}
          className="size-full object-cover"
        />
      ) : (
        <Image
          src={item.image}
          alt={item.title}
          width={dims.w}
          height={dims.h}
          sizes={
            compactWidth
              ? "(min-width: 640px) 280px, 44vw"
              : "(min-width: 1280px) 300px, (min-width: 1024px) 24vw, 44vw"
          }
          quality={78}
          loading="lazy"
          decoding="async"
          draggable={false}
          style={{ objectPosition: item.objectPosition ?? "50% 50%" }}
          className="size-full object-cover"
        />
      )}

      {/* Hover-only subtle bottom scrim & quiet metadata — zero image color tint, zero card lift/tilt */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#030903]/72 via-[#030903]/22 to-transparent opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 opacity-0 translate-y-1.5 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
        <div className="min-w-0">
          <p className="truncate font-display text-[0.9rem] font-semibold tracking-[-0.02em] text-[#F4F5F0]">
            {item.title}
          </p>
          {item.client && (
            <p className="truncate font-sans text-[0.68rem] uppercase tracking-[0.14em] text-[#D5FF69]/90">
              {item.client}
            </p>
          )}
        </div>
        {item.year && (
          <span className="shrink-0 font-sans text-[0.68rem] tabular-nums text-[#F4F5F0]/75">
            {item.year}
          </span>
        )}
      </div>
    </article>
  );
}

"use client";

/**
 * TestimonialMarqueeCard — adapted from Motion Brew's `AvatarTestimonial`
 * (https://motion-brew.com/components/avatar-testimonial) and `TestimonialStack`
 * (https://motion-brew.com/components/testimonial-stack), MIT License
 * Copyright (c) 2026 Md Eftakher.
 *
 * Preserves Motion Brew's testimonial card hierarchy (top rating indicator +
 * circular Quote badge, clean editorial blockquote, bottom author lockup with
 * initials monogram and role/project designation) styled for PSN Studio's
 * warm off-white editorial light theme (`#F4F5F0` canvas, crisp `#FFFFFF` /
 * `#F8F9F5` cards, `#142018` typography, `#E3E7DD` borders, restrained `#B7FF00`
 * micro-accents).
 */

import * as React from "react";
import { type ClassValue, clsx } from "clsx";
import { Quote, Star } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { StudioTestimonial } from "@/data/testimonials";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface TestimonialMarqueeCardProps {
  item: StudioTestimonial;
  /** Subtle tonal variation (`#FFFFFF` vs `#F8F9F5`) across alternating lanes. */
  tone?: "primary" | "elevated";
  className?: string;
}

export const TestimonialMarqueeCard = React.memo(function TestimonialMarqueeCard({
  item,
  tone = "primary",
  className,
}: TestimonialMarqueeCardProps) {
  const rating = Math.max(0, Math.min(5, Math.round(item.rating)));

  return (
    <figure
      data-review-card
      className={cn(
        "group relative flex h-[214px] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-[#E3E7DD] px-5 py-5 transition-colors duration-300 hover:border-[#CFD6C5] sm:h-[224px] sm:rounded-[24px] sm:px-6 sm:py-5",
        item.widthVariant === "wide"
          ? "w-[324px] sm:w-[396px] lg:w-[440px]"
          : "w-[296px] sm:w-[356px] lg:w-[388px]",
        tone === "elevated" ? "bg-[#F8F9F5]" : "bg-[#FFFFFF]",
        "shadow-[0_1px_2px_rgba(20,32,24,0.03),0_10px_24px_-18px_rgba(20,32,24,0.1)]",
        className,
      )}
    >
      {/* Top bar — Motion Brew AvatarTestimonial rating stars + circular Quote badge */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex items-center gap-0.5"
            role="img"
            aria-label={`${rating} out of 5 stars`}
          >
            {Array.from({ length: 5 }, (_, idx) => (
              <Star
                key={idx}
                className={cn(
                  "size-3.5",
                  idx < rating
                    ? "fill-[#B7FF00] text-[#24500B]/35"
                    : "fill-[#E3E7DD] text-[#E3E7DD]",
                )}
                strokeWidth={1.35}
                aria-hidden="true"
              />
            ))}
          </span>
          <span className="whitespace-nowrap font-display text-[0.62rem] font-medium uppercase tracking-[0.12em] text-[#5C665E] sm:text-[0.66rem] sm:tracking-[0.14em]">
            {item.discipline}
          </span>
        </div>

        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full border border-[#E3E7DD] bg-[#F4F5F0] text-[#142018]/65"
        >
          <Quote className="size-3.5 fill-current" strokeWidth={0} />
        </span>
      </div>

      {/* Center — Crisp editorial review blockquote */}
      <blockquote className="my-auto py-3">
        <p className="line-clamp-3 font-sans text-[0.9rem] leading-[1.58] tracking-[-0.01em] text-[#142018]/88 sm:text-[0.95rem]">
          &ldquo;{item.quote}&rdquo;
        </p>
      </blockquote>

      {/* Footer — Reviewer monogram, name, and role/project designation */}
      <figcaption className="flex items-center gap-3 border-t border-[#E3E7DD]/85 pt-3.5">
        <span
          aria-hidden="true"
          className="relative grid size-8 shrink-0 place-items-center rounded-full border border-[#E3E7DD] bg-[#F4F5F0] font-display text-[0.68rem] font-semibold tracking-[0.06em] text-[#142018]"
        >
          {item.monogram}
          <span className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full border border-white bg-[#B7FF00]" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[0.83rem] font-semibold leading-tight tracking-[-0.01em] text-[#142018]">
            {item.name}
          </p>
          <p className="mt-0.5 truncate font-sans text-[0.73rem] leading-tight text-[#636E66]">
            {item.designation}
          </p>
        </div>
      </figcaption>
    </figure>
  );
});

"use client";

/**
 * TestimonialMarqueeCard — Refined editorial testimonial card for PSN Studio's
 * warm off-white light canvas (`#F4F5F0` background, crisp `#FFFFFF` / `#FAFAF7`
 * surfaces, `#071607` deep forest-green ink, warm grey borders, restrained
 * `#B7FF00` lime micro-accents).
 *
 * Hierarchy:
 *   Top    — Circular profile photo (or refined initials avatar), reviewer name,
 *            conditional verified badge (never shown on placeholders), star
 *            rating, and subtle discipline category pill.
 *   Middle — Tasteful editorial quotation with comfortable leading & clamping.
 *   Bottom — Clean hairline divider with designation and company name.
 */

import * as React from "react";
import { type ClassValue, clsx } from "clsx";
import { BadgeCheck, Quote } from "lucide-react";
import { twMerge } from "tailwind-merge";
import {
  formatReviewerMeta,
  getReviewerInitials,
  type PublicTestimonial,
} from "@/lib/testimonials";

function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export interface TestimonialMarqueeCardProps {
  item: PublicTestimonial;
  /** Subtle tonal variation (`#FFFFFF` vs `#FAFAF7`) across alternating lanes. */
  tone?: "primary" | "elevated";
  /** True only on the primary non-duplicate pass for deterministic inspection. */
  isPrimaryPass?: boolean;
  /** Eagerly decode moving marquee avatars once the section approaches viewport. */
  eagerAvatar?: boolean;
  className?: string;
}

export const TestimonialMarqueeCard = React.memo(function TestimonialMarqueeCard({
  item,
  tone = "primary",
  isPrimaryPass = true,
  eagerAvatar = false,
  className,
}: TestimonialMarqueeCardProps) {
  const [failedImageUrl, setFailedImageUrl] = React.useState<string | null>(
    null,
  );
  const showProfilePhoto =
    Boolean(item.profileImageUrl) && failedImageUrl !== item.profileImageUrl;
  const rating = Math.max(1, Math.min(5, Math.round(item.rating)));
  const initials = getReviewerInitials(item.reviewerName);
  const showVerified = item.isVerified && !item.isPlaceholder;
  const { role, company } = formatReviewerMeta(
    item.reviewerRole,
    item.companyName,
  );
  const footerLine =
    role && company ? `${role} · ${company}` : role || company || item.category;

  return (
    <figure
      data-review-card
      data-testimonial-id={item.id}
      data-testimonial-primary={isPrimaryPass ? "true" : "false"}
      data-testimonial-category={item.category}
      data-testimonial-rating={rating}
      data-testimonial-verified={showVerified ? "true" : "false"}
      className={cn(
        "group relative flex h-[248px] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] border border-[#E2E5DC] px-5 py-5 transition-colors duration-300 hover:border-[#CDD3C4] sm:h-[258px] sm:rounded-[24px] sm:px-6 sm:py-6",
        item.widthVariant === "wide"
          ? "w-[320px] sm:w-[402px] lg:w-[446px]"
          : "w-[296px] sm:w-[362px] lg:w-[396px]",
        tone === "elevated" ? "bg-[#FAFAF7]" : "bg-[#FFFFFF]",
        "shadow-[0_1px_2px_rgba(7,22,7,0.03),0_12px_28px_-22px_rgba(7,22,7,0.14)]",
        className,
      )}
    >
      {/* Top Area — Profile photo / initials avatar, full-width reviewer name + verified check, star rating & category */}
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="relative size-11 shrink-0 overflow-hidden rounded-full border border-[#DDE1D6] bg-[#EFF2EA]">
          {showProfilePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.profileImageUrl!}
              alt={item.reviewerName}
              loading={eagerAvatar ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
              onError={() => setFailedImageUrl(item.profileImageUrl)}
              data-testimonial-avatar="photo"
              className="size-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              data-testimonial-avatar="initials"
              className="grid size-full place-items-center font-display text-[0.76rem] font-semibold tracking-[0.04em] text-[#071607]"
            >
              {initials}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <p
              title={item.reviewerName}
              className="truncate font-display text-[0.9rem] font-semibold leading-tight tracking-[-0.015em] text-[#071607]"
            >
              {item.reviewerName}
            </p>
            {showVerified && (
              <span
                title="Verified client"
                aria-label="Verified client"
                className="inline-flex shrink-0 items-center text-[#24500B]"
              >
                <BadgeCheck
                  className="size-3.5 fill-[#B7FF00] text-[#071607]"
                  strokeWidth={1.9}
                />
              </span>
            )}
          </div>

          <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <svg
              viewBox="0 0 74 12"
              width="74"
              height="12"
              className="h-3 w-[74px] shrink-0"
              role="img"
              aria-label={`${rating} out of 5 stars`}
            >
              {Array.from({ length: 5 }, (_, idx) => {
                const active = idx < rating;
                return (
                  <path
                    key={idx}
                    transform={`translate(${idx * 15} 0)`}
                    d="M6 0.9L7.52 4.02L10.96 4.52L8.48 6.94L9.06 10.36L6 8.75L2.94 10.36L3.52 6.94L1.04 4.52L4.48 4.02L6 0.9Z"
                    fill={active ? "#B7FF00" : "#E4E7DE"}
                    stroke={active ? "rgba(36,80,11,0.45)" : "#E4E7DE"}
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                );
              })}
            </svg>

            <span
              aria-hidden="true"
              className="h-3 w-px shrink-0 bg-[#DDE1D6]"
            />

            <span className="truncate font-display text-[0.63rem] font-medium uppercase tracking-[0.11em] text-[#4C584F]">
              {item.category}
            </span>
          </div>
        </div>
      </div>

      {/* Middle Area — Editorial review quotation with subtle quote mark */}
      <blockquote className="my-auto py-3">
        <div className="flex items-start gap-2.5">
          <Quote
            aria-hidden="true"
            className="mt-1 size-3.5 shrink-0 text-[#24500B]/28"
            strokeWidth={1.75}
          />
          <p className="line-clamp-4 min-w-0 flex-1 break-words font-sans text-[0.9rem] leading-[1.6] tracking-[-0.008em] text-[#071607]/84 sm:text-[0.935rem]">
            {item.reviewText}
          </p>
        </div>
      </blockquote>

      {/* Bottom Area — Reviewer designation and company name */}
      <figcaption className="flex min-w-0 items-center justify-between gap-3 border-t border-[#E6E9E0] pt-3">
        <p
          title={footerLine}
          className="min-w-0 flex-1 truncate font-sans text-[0.76rem] leading-tight text-[#5D6660]"
        >
          {role && company ? (
            <>
              <span className="font-medium text-[#071607]/80">{role}</span>
              <span aria-hidden="true" className="mx-1.5 text-[#B4BCB2]">
                ·
              </span>
              <span>{company}</span>
            </>
          ) : (
            <span className="font-medium text-[#071607]/75">{footerLine}</span>
          )}
        </p>

        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/15"
        />
      </figcaption>
    </figure>
  );
});

"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { PortfolioCategory, PortfolioItem } from "@/data/portfolio";
import { useHydratedReducedMotion, useNearViewport } from "@/lib/motion";

function PortfolioGridPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14"
    >
      <div className="min-h-[620px] w-full rounded-[30px] bg-[#071607] shadow-[0_32px_72px_-36px_rgba(3,9,3,0.42)] sm:rounded-[36px] lg:h-[min(820px,calc(100svh-72px))] lg:rounded-[46px]" />
    </div>
  );
}

const PortfolioShowcaseGrid = dynamic(
  () =>
    import("@/components/sections/PortfolioShowcaseGrid").then(
      (m) => m.PortfolioShowcaseGrid,
    ),
  { ssr: false, loading: () => <PortfolioGridPlaceholder /> },
);

interface PortfolioShowcaseProps {
  /** Optional props for future Server Component / Admin Panel API injection. */
  items?: readonly PortfolioItem[];
  categories?: readonly PortfolioCategory[];
}

/**
 * Lightweight zero-GSAP shell for the Selected Work section.
 * Renders the centered "Selected Work" heading immediately with a subtle
 * IntersectionObserver CSS reveal and dynamically hydrates the multi-column
 * GSAP parallax gallery only as the user approaches `#work`.
 */
export function PortfolioShowcase({
  items,
  categories,
}: PortfolioShowcaseProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const still = useHydratedReducedMotion();
  const nearViewport = useNearViewport(sectionRef, "650px 0px");
  const headingSeen = useNearViewport(headingRef, "-80px 0px");
  const headingShown = still || headingSeen;

  return (
    <section
      id="work"
      ref={sectionRef}
      aria-labelledby="selected-work-heading"
      className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-28 pt-24 text-[#030903] sm:pb-32 sm:pt-28 lg:pb-40 lg:pt-32"
    >
      {/* Centered Section Introduction — Single Heading on Clean Ash-White Canvas */}
      <div className="mx-auto flex max-w-[1400px] justify-center px-5 pb-12 text-center sm:px-8 sm:pb-16 lg:px-10 lg:pb-20">
        <h2
          id="selected-work-heading"
          ref={headingRef}
          className={`font-display text-[clamp(2.55rem,5.8vw,5.1rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-[#030903] transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            headingShown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
          }`}
        >
          Selected Work
        </h2>
      </div>

      {nearViewport ? (
        <PortfolioShowcaseGrid items={items} categories={categories} />
      ) : (
        <PortfolioGridPlaceholder />
      )}
    </section>
  );
}

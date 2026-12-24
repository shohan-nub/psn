"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { FAQ_ITEMS, FAQ_SECTION_COPY, type FaqItem } from "@/data/faq";
import { useNearViewport } from "@/lib/motion";

const FaqSectionContent = dynamic(
  () =>
    import("@/components/sections/FaqSectionContent").then(
      (m) => m.FaqSectionContent,
    ),
  { ssr: false },
);

function FaqStaticShell({ items }: { items: readonly FaqItem[] }) {
  return (
    <div>
      <header className="text-center">
        <p className="inline-flex items-center justify-center gap-2 font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#5C665E]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/18"
          />
          {FAQ_SECTION_COPY.eyebrow}
        </p>

        <h2
          id="faq-heading"
          className="mt-3.5 font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.036em] text-[#071607] sm:mt-4 sm:text-[2.55rem] lg:text-[2.95rem]"
        >
          {FAQ_SECTION_COPY.heading}
        </h2>
      </header>

      <div className="mt-10 space-y-3 sm:mt-12 lg:mt-14">
        {items.map((item, idx) => (
          <div
            key={item.id}
            className={
              idx === 0
                ? "rounded-[24px] border border-[#E3E7DD] bg-[#FFFFFF] px-5 py-5 sm:px-7 sm:py-6"
                : "rounded-[22px] border border-transparent bg-[#ECEFE8] px-5 py-4 sm:px-7 sm:py-[18px]"
            }
          >
            <p className="font-display text-[0.98rem] font-medium text-[#071607] sm:text-[1.04rem]">
              {item.question}
            </p>
            {idx === 0 && (
              <p className="mt-3 pr-8 font-sans text-[0.92rem] leading-[1.68] text-[#5A665E]">
                {item.answer}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export interface FaqSectionProps {
  items?: readonly FaqItem[];
}

/**
 * Centered, minimal FAQ section with an exact-height zero-motion SSR shell.
 * Keeps full SEO FAQ copy in SSR HTML while deferring `motion/react` and
 * `BlurAccordion`'s ResizeObserver/offsetHeight measurements until near viewport.
 */
export function FaqSection({ items = FAQ_ITEMS }: FaqSectionProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const nearViewport = useNearViewport(sectionRef, "750px 0px");

  return (
    <section
      id="faq"
      ref={sectionRef}
      aria-labelledby="faq-heading"
      data-faq-section
      className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-24 pt-10 text-[#071607] sm:pb-32 sm:pt-14 lg:pb-40 lg:pt-20"
    >
      <div className="mx-auto max-w-[760px] px-4 sm:px-6">
        {nearViewport ? (
          <FaqSectionContent items={items} />
        ) : (
          <FaqStaticShell items={items} />
        )}
      </div>
    </section>
  );
}

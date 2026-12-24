"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  CONTACT_CONTENT,
  CONTACT_CTA,
  CONTACT_PROFILE,
} from "@/data/contact";
import { ArrowUpRight } from "@/components/ui/icons";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { useNearViewport } from "@/lib/motion";

const ContactInquiryContent = dynamic(
  () =>
    import("@/components/sections/ContactInquiryContent").then(
      (m) => m.ContactInquiryContent,
    ),
  { ssr: false },
);

function ContactStaticShell() {
  const isExternal =
    CONTACT_CTA.href.startsWith("http://") ||
    CONTACT_CTA.href.startsWith("https://");

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-[#E3E7DD] bg-[#FFFFFF] p-5 shadow-[0_24px_60px_-34px_rgba(3,9,3,0.16)] sm:rounded-[34px] sm:p-7 lg:rounded-[38px] lg:p-10 xl:p-12">
      <div className="grid grid-cols-1 items-center gap-8 sm:gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 xl:gap-16">
        <div
          data-contact-visual
          className="relative aspect-[4/3.6] w-full overflow-hidden rounded-[22px] border border-[#E3E7DD] bg-[linear-gradient(155deg,#EEF0E9_0%,#E6EAE0_52%,#DFE5D8_100%)] sm:aspect-[16/10] sm:rounded-[26px] lg:aspect-[4/4.2] lg:min-h-[430px] lg:rounded-[28px]"
        >
          <div className="flex h-full w-full items-center justify-center">
            <div className="flex size-24 items-center justify-center rounded-full border border-[#071607]/[0.1] bg-[#071607] sm:size-28">
              <span className="font-display text-[1.45rem] font-semibold tracking-[0.18em] text-[#F4F5F0] sm:text-[1.65rem]">
                {CONTACT_PROFILE.monogram}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start px-1 pb-2 sm:px-2 lg:py-4 lg:pr-4 xl:pr-8">
          <p className="inline-flex items-center gap-2 font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#5C665E]">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/18"
            />
            {CONTACT_CONTENT.eyebrow}
          </p>

          <h2
            id="contact-feature-heading"
            className="mt-4 font-display text-[2.1rem] font-semibold leading-[1.06] tracking-[-0.036em] text-[#030903] sm:text-[2.65rem] lg:text-[2.95rem] xl:text-[3.35rem]"
          >
            {CONTACT_CONTENT.headingLead}{" "}
            <span className="mt-1 block">
              <span className="font-serif font-medium italic tracking-[-0.015em] text-[#142D0B]">
                {CONTACT_CONTENT.headingItalic}
              </span>{" "}
              {CONTACT_CONTENT.headingTail}
            </span>
          </h2>

          <p className="mt-5 max-w-[44ch] font-sans text-[0.98rem] leading-[1.68] text-[#56625A] sm:text-[1.04rem]">
            {CONTACT_CONTENT.description}
          </p>

          <p className="mt-4 font-display text-[0.94rem] font-medium tracking-[-0.01em] text-[#071607] sm:text-[0.98rem]">
            {CONTACT_CONTENT.supportingLine}
          </p>

          <div className="mt-8 w-full sm:mt-9 sm:w-auto">
            <a
              href={CONTACT_CTA.href}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              data-contact-cta
              className="group inline-flex h-[54px] w-full items-center justify-between gap-5 rounded-full bg-[#071607] pl-7 pr-2 font-display text-[0.92rem] font-medium tracking-[-0.01em] text-[#F4F5F0] outline-none transition-colors duration-200 hover:bg-[#142D0B] sm:w-auto sm:justify-start"
            >
              <span>{CONTACT_CTA.label}</span>
              <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-[#B7FF00] text-[#030903]">
                <ArrowUpRight className="size-4" />
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ContactInquirySectionProps {
  visualMedia?: ResolvedSlotMedia | null;
}

/**
 * Lightweight zero-motion SSR shell for the Contact Feature Card.
 * Preserves exact card dimensions (CLS = 0), SEO copy, and CTA anchor while
 * deferring `motion/react` `useScroll` parallax and the 2D contour canvas until
 * the visitor approaches `#contact`.
 */
export function ContactInquirySection({
  visualMedia = null,
}: ContactInquirySectionProps = {}) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const nearViewport = useNearViewport(sectionRef, "750px 0px");

  return (
    <section
      id="contact"
      ref={sectionRef}
      aria-labelledby="contact-feature-heading"
      data-contact-section
      className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-24 pt-14 text-[#030903] sm:pb-28 sm:pt-18 lg:pb-32 lg:pt-24"
    >
      <div className="mx-auto max-w-[1460px] px-4 sm:px-6 lg:px-10 xl:px-14">
        {nearViewport ? (
          <ContactInquiryContent
            sectionRef={sectionRef}
            visualMedia={visualMedia}
          />
        ) : (
          <ContactStaticShell />
        )}
      </div>
    </section>
  );
}

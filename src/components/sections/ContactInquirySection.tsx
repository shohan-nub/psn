"use client";

import * as React from "react";
import { motion, useScroll, useTransform } from "motion/react";
import {
  CONTACT_CONTENT,
  CONTACT_CTA,
  CONTACT_PROFILE,
} from "@/data/contact";
import { ContourFeatureSurface } from "@/components/ui/ContourFeatureSurface";
import { ArrowUpRight } from "@/components/ui/icons";
import { useHydratedReducedMotion } from "@/lib/motion";

/**
 * Reserved visual container for the left side of the Contact feature card.
 * Ready for `public/images/contact-profile.jpg` (swap in by adding the file
 * and setting `CONTACT_PROFILE.hasCustomImage = true`). Supports subtle
 * scroll-linked vertical parallax when motion is enabled.
 */
function ContactVisualArea({
  sectionRef,
  still,
}: {
  sectionRef: React.RefObject<HTMLElement | null>;
  still: boolean;
}) {
  const [imageFailed, setImageFailed] = React.useState(false);
  const showImage = CONTACT_PROFILE.hasCustomImage && !imageFailed;

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [-14, 14]);

  return (
    <div
      data-contact-visual
      data-portrait-path={CONTACT_PROFILE.imageSrc}
      className="relative aspect-[4/3.6] w-full overflow-hidden rounded-[22px] border border-[#E3E7DD] bg-[#EAEDE5] sm:aspect-[16/10] sm:rounded-[26px] lg:aspect-[4/4.2] lg:min-h-[430px] lg:rounded-[28px]"
    >
      <motion.div
        style={still ? undefined : { y: parallaxY }}
        className="h-full w-full scale-[1.05] will-change-transform"
      >
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={CONTACT_PROFILE.imageSrc}
            alt={CONTACT_PROFILE.imageAlt}
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label="PSN Studio visual placeholder"
            className="relative flex h-full w-full flex-col justify-between bg-[linear-gradient(155deg,#EEF0E9_0%,#E6EAE0_52%,#DFE5D8_100%)] p-8 sm:p-10"
          >
            {/* Subtle architectural studio grid hairlines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-5 rounded-[18px] border border-[#071607]/[0.06] sm:inset-7"
            />

            {/* Top studio badge */}
            <div className="relative z-10 flex items-center justify-between">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#071607]/[0.08] bg-[#FFFFFF]/80 px-3 py-1 font-display text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-[#071607]/70">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/20"
                />
                PSN Studio
              </span>
              <span className="font-serif text-[0.78rem] italic text-[#071607]/42">
                Est. Creative Direction
              </span>
            </div>

            {/* Center minimal PSN monogram emblem */}
            <div className="relative z-10 my-auto flex flex-col items-center justify-center py-6 text-center">
              <div className="flex size-24 items-center justify-center rounded-full border border-[#071607]/[0.1] bg-[#071607] shadow-[0_18px_38px_-22px_rgba(3,9,3,0.45)] sm:size-28">
                <span className="font-display text-[1.45rem] font-semibold tracking-[0.18em] text-[#F4F5F0] sm:text-[1.65rem]">
                  {CONTACT_PROFILE.monogram}
                </span>
              </div>
              <span
                aria-hidden="true"
                className="mt-5 h-[2px] w-10 rounded-full bg-[#B7FF00]"
              />
            </div>

            {/* Quiet bottom editorial balance */}
            <div className="relative z-10 flex items-center justify-between text-[0.64rem] font-medium uppercase tracking-[0.16em] text-[#071607]/42">
              <span className="font-display">Creative Direction</span>
              <span className="font-display">PSN · 01</span>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/**
 * Minimal, editorial two-column Contact Feature Card built on Motion Brew's
 * Contour Feature Card foundation and adapted cleanly to PSN Studio's warm
 * off-white, forest-green, and lime visual identity.
 */
export function ContactInquirySection() {
  const sectionRef = React.useRef<HTMLElement>(null);
  const still = useHydratedReducedMotion();

  const isExternal =
    CONTACT_CTA.href.startsWith("http://") ||
    CONTACT_CTA.href.startsWith("https://");

  return (
    <section
      id="contact"
      ref={sectionRef}
      aria-labelledby="contact-feature-heading"
      data-contact-section
      className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-24 pt-14 text-[#030903] sm:pb-28 sm:pt-18 lg:pb-32 lg:pt-24"
    >
      <div className="mx-auto max-w-[1460px] px-4 sm:px-6 lg:px-10 xl:px-14">
        <ContourFeatureSurface className="p-5 sm:p-7 lg:p-10 xl:p-12">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-10 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 xl:gap-16">
            {/* LEFT — Clean visual/image placeholder area */}
            <ContactVisualArea sectionRef={sectionRef} still={still} />

            {/* RIGHT — Editorial headline, short description, supporting line, single CTA */}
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
                  className="group inline-flex h-[54px] w-full items-center justify-between gap-5 rounded-full bg-[#071607] pl-7 pr-2 font-display text-[0.92rem] font-medium tracking-[-0.01em] text-[#F4F5F0] outline-none transition-colors duration-200 hover:bg-[#142D0B] focus-visible:ring-2 focus-visible:ring-[#071607]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFFFF] sm:w-auto sm:justify-start"
                >
                  <span>{CONTACT_CTA.label}</span>
                  <span className="grid size-[38px] shrink-0 place-items-center rounded-full bg-[#B7FF00] text-[#030903]">
                    <ArrowUpRight className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </a>
              </div>
            </div>
          </div>
        </ContourFeatureSurface>
      </div>
    </section>
  );
}

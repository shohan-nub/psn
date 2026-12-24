"use client";

import * as React from "react";
import Image from "next/image";
import { Logo } from "@/components/brand/Logo";
import { CmsMediaView } from "@/components/cms/CmsMediaView";
import { PsnGlobeCard } from "@/components/footer/PsnGlobeCard";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import {
  FOOTER_CONNECT_LINKS,
  FOOTER_COPY,
  FOOTER_EXPLORE_LINKS,
  FOOTER_SERVICE_LINKS,
  type FooterLinkItem,
} from "@/data/footer";
import { useHydratedReducedMotion, useNearViewport } from "@/lib/motion";

function FooterColumn({
  heading,
  items,
}: {
  heading: string;
  items: readonly FooterLinkItem[];
}) {
  return (
    <div>
      <h3 className="font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#EDF2DC]/42">
        {heading}
      </h3>
      <ul className="mt-4 flex flex-col gap-2.5 sm:mt-5">
        {items.map((item) => (
          <li key={item.label}>
            {item.href ? (
              <a
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
                data-footer-nav-link
                className="inline-block font-sans text-[0.9rem] leading-snug text-[#EDF2DC]/76 outline-none transition-colors duration-200 hover:text-[#B7FF00] focus-visible:text-[#B7FF00] focus-visible:underline focus-visible:underline-offset-4"
              >
                {item.label}
              </a>
            ) : (
              <span
                aria-disabled="true"
                title={`${item.label} link not configured yet`}
                className="inline-block font-sans text-[0.9rem] leading-snug text-[#EDF2DC]/38"
              >
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Three-part architectural PSN Studio footer:
 * - PART A: Seamless, borderless 3D Globe environment floating in continuous `#030903`.
 * - PART B: Clean five-column studio navigation & minimal contact invitation.
 * - PART C: Oversized official PSN Studio wordmark signature spanning the bottom.
 */
export interface FooterSectionProps {
  logoMedia?: ResolvedSlotMedia | null;
  ambientMedia?: ResolvedSlotMedia | null;
}

export function FooterSection({
  logoMedia = null,
  ambientMedia = null,
}: FooterSectionProps = {}) {
  const still = useHydratedReducedMotion();
  const wordmarkRef = React.useRef<HTMLDivElement>(null);
  const wordmarkVisible = useNearViewport(wordmarkRef, "0px 0px");
  const [wordmarkFailedSrc, setWordmarkFailedSrc] = React.useState<
    string | null
  >(null);

  const customLogoSrc =
    logoMedia && logoMedia.kind === "image" ? logoMedia.src : null;
  const activeWordmarkSrc =
    customLogoSrc && wordmarkFailedSrc !== customLogoSrc ? customLogoSrc : null;

  return (
    <footer
      aria-label="PSN Studio Footer"
      data-site-footer
      className="relative w-full overflow-x-clip bg-[#030903] text-[#F4F5F0]"
    >
      {/* PART A — Seamless, Borderless Globe Environment (+ optional CMS ambient media) */}
      <div className="relative">
        {ambientMedia && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <CmsMediaView
              media={ambientMedia}
              alt="PSN Studio Footer Visual"
              data-cms-slot="footer.supported_footer_visuals"
              className="size-full object-cover opacity-28"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#030903]/75 via-[#030903]/45 to-[#030903]" />
          </div>
        )}
        <div className="relative z-10">
          <PsnGlobeCard />
        </div>
      </div>

      {/* PART B — Clean Five-Column Studio Footer Navigation */}
      <div className="mx-auto max-w-[1460px] px-5 sm:px-8 lg:px-12 xl:px-16">
        <div
          data-footer-nav-grid
          className="grid grid-cols-2 gap-x-8 gap-y-10 border-t border-[#F4F5F0]/[0.09] py-12 sm:grid-cols-3 sm:py-16 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)_minmax(0,1.1fr)_minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-x-10 lg:py-20 xl:gap-x-12"
        >
          {/* Column 1 — PSN Studio */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <a
              href="#"
              aria-label="PSN Studio — Back to top"
              className="inline-block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF00]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#030903]"
            >
              <Logo
                size="sm"
                decorative
                src={customLogoSrc}
                className="h-[30px] sm:h-[34px]"
              />
            </a>

            <p className="mt-4 max-w-[30ch] font-sans text-[0.9rem] leading-[1.68] text-[#EDF2DC]/60">
              {FOOTER_COPY.brandDescription}
            </p>
          </div>

          {/* Column 2 — Explore */}
          <FooterColumn
            heading={FOOTER_COPY.exploreHeading}
            items={FOOTER_EXPLORE_LINKS}
          />

          {/* Column 3 — Services */}
          <FooterColumn
            heading={FOOTER_COPY.servicesHeading}
            items={FOOTER_SERVICE_LINKS}
          />

          {/* Column 4 — Connect */}
          <FooterColumn
            heading={FOOTER_COPY.connectHeading}
            items={FOOTER_CONNECT_LINKS}
          />

          {/* Column 5 — Get in Touch */}
          <div className="col-span-2 sm:col-span-2 lg:col-span-1">
            <h3 className="font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#EDF2DC]/42">
              {FOOTER_COPY.getInTouchHeading}
            </h3>

            <p className="mt-4 font-sans text-[0.92rem] leading-[1.6] text-[#EDF2DC]/72 sm:mt-5">
              {FOOTER_COPY.getInTouchPrompt}
            </p>

            <a
              href={FOOTER_COPY.getInTouchCtaHref}
              data-footer-contact-link
              className="group mt-3.5 inline-flex items-center gap-2 border-b border-[#B7FF00]/45 pb-1 font-display text-[0.94rem] font-medium tracking-[-0.01em] text-[#F4F5F0] outline-none transition-colors duration-200 hover:border-[#B7FF00] hover:text-[#B7FF00] focus-visible:border-[#B7FF00] focus-visible:text-[#B7FF00]"
            >
              <span>{FOOTER_COPY.getInTouchCtaLabel}</span>
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="size-3.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              >
                <path d="M3 8h10" />
                <path d="M9 4l4 4-4 4" />
              </svg>
            </a>
          </div>
        </div>

        {/* Quiet Copyright Utility Bar */}
        <div className="flex flex-col gap-3 border-t border-[#F4F5F0]/[0.08] py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-sans text-[0.8rem] tracking-[0.005em] text-[#EDF2DC]/46">
            {FOOTER_COPY.copyright}
          </p>

          <a
            href="#"
            className="inline-flex items-center gap-1.5 font-display text-[0.78rem] font-medium tracking-[0.04em] text-[#EDF2DC]/46 outline-none transition-colors duration-200 hover:text-[#B7FF00] focus-visible:text-[#B7FF00]"
          >
            <span>Back to top</span>
            <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>

      {/* PART C — Large Full-Width Official PSN Studio Brand Signature */}
      <div
        ref={wordmarkRef}
        data-footer-wordmark
        className="mx-auto max-w-[1460px] border-t border-[#F4F5F0]/[0.06] px-5 pb-10 pt-10 sm:px-8 sm:pb-12 sm:pt-14 lg:px-12 lg:pb-14 lg:pt-16 xl:px-16"
      >
        <div
          className={`mx-auto w-full max-w-[1160px] transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            still || wordmarkVisible
              ? "translate-y-0 opacity-100"
              : "translate-y-4 opacity-0"
          }`}
        >
          {activeWordmarkSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeWordmarkSrc}
              alt="PSN Studio"
              width={731}
              height={258}
              loading="lazy"
              decoding="async"
              data-cms-slot="footer.official_logo"
              onError={() => setWordmarkFailedSrc(activeWordmarkSrc)}
              className="block h-auto w-full select-none object-contain opacity-[0.95]"
            />
          ) : (
            <Image
              src="/brand/psn-studio-logo.png"
              alt="PSN Studio"
              width={731}
              height={258}
              sizes="(min-width: 1280px) 1160px, 92vw"
              quality={90}
              loading="lazy"
              className="block h-auto w-full select-none object-contain opacity-[0.95]"
            />
          )}
        </div>
      </div>
    </footer>
  );
}

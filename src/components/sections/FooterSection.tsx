"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Logo } from "@/components/brand/Logo";
import { PsnGlobeCard } from "@/components/footer/PsnGlobeCard";
import { MagneticButton } from "@/components/ui/MagneticButton";
import {
  FOOTER_COPY,
  FOOTER_NAV_LINKS,
  FOOTER_SOCIAL_LINKS,
} from "@/data/footer";
import { PSN_DURATION, PSN_EASE, useHydratedReducedMotion } from "@/lib/motion";

/**
 * Signature PSN Studio Footer built around Motion Brew's `GlobeCard` as the
 * primary visual centerpiece, balanced with the official PSN Studio logo,
 * editorial brand statement, closing CTA (Motion Brew `MagneticButton`),
 * minimal navigation, and copyright line inside a deep forest-green matte
 * architectural panel on the `#F4F5F0` website canvas.
 */
export function FooterSection() {
  const still = useHydratedReducedMotion();

  return (
    <footer
      aria-label="PSN Studio Footer"
      data-site-footer
      className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-6 pt-4 text-[#F4F5F0] sm:pb-8 sm:pt-6 lg:pb-10 lg:pt-8"
    >
      <div className="mx-auto max-w-[1460px] px-4 sm:px-6 lg:px-10 xl:px-14">
        <motion.div
          initial={still ? false : { opacity: 0, y: 16 }}
          whileInView={still ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{
            duration: still ? 0 : PSN_DURATION.base,
            ease: PSN_EASE,
          }}
          className="relative overflow-hidden rounded-[32px] border border-[#142D0B]/90 bg-[#071607] px-6 pb-8 pt-9 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_32px_72px_-36px_rgba(3,9,3,0.44),0_12px_28px_-16px_rgba(3,9,3,0.22)] sm:rounded-[38px] sm:px-9 sm:pb-10 sm:pt-12 lg:rounded-[46px] lg:px-12 lg:pb-11 lg:pt-14 xl:px-16 xl:pt-16"
        >
          {/* UPPER TWO-COLUMN SIGNATURE: Area A (Brand Statement + Closing CTA) & Area B (Large Globe Centerpiece) */}
          <div className="grid grid-cols-1 items-stretch gap-9 sm:gap-11 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)] lg:gap-12 xl:gap-16">
            {/* Area A — Brand Statement & Minimal Closing CTA */}
            <div className="flex flex-col justify-between gap-10 py-1 lg:py-3">
              <div>
                <a
                  href="#"
                  aria-label="PSN Studio — Back to top"
                  className="inline-block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#B7FF00]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#071607]"
                >
                  <Logo size="lg" decorative className="h-[34px] sm:h-[40px]" />
                </a>

                <h2 className="mt-7 font-display text-[2.15rem] font-semibold leading-[1.03] tracking-[-0.038em] text-[#F4F5F0] sm:mt-9 sm:text-[2.7rem] lg:text-[3rem] xl:text-[3.4rem]">
                  <span className="block">{FOOTER_COPY.statementLead}</span>
                  <span className="mt-1 block">
                    <span className="font-serif font-medium italic tracking-[-0.015em] text-[#D5FF69]">
                      {FOOTER_COPY.statementItalic}
                    </span>{" "}
                    {FOOTER_COPY.statementTail}
                  </span>
                </h2>

                <p className="mt-5 max-w-[38ch] font-sans text-[0.95rem] leading-[1.68] text-[#EDF2DC]/68 sm:text-[1.02rem]">
                  {FOOTER_COPY.supportingText}
                </p>
              </div>

              {/* Minimal Closing CTA */}
              <div className="border-t border-[#F4F5F0]/[0.09] pt-7 sm:pt-8">
                <p className="font-sans text-[0.9rem] leading-relaxed text-[#EDF2DC]/62 sm:text-[0.95rem]">
                  {FOOTER_COPY.ctaPromptLead}
                </p>
                <p className="mt-1 font-display text-[1.24rem] font-medium tracking-[-0.02em] text-[#F4F5F0] sm:text-[1.42rem]">
                  {FOOTER_COPY.ctaPromptAction}
                </p>

                <div className="mt-6">
                  <MagneticButton
                    href={FOOTER_COPY.ctaHref}
                    data-footer-cta
                    className="group h-[50px] bg-[#B7FF00] px-6 text-[0.92rem] font-semibold tracking-[-0.01em] text-[#030903] hover:bg-[#D5FF69] focus-visible:ring-2 focus-visible:ring-[#B7FF00] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071607]"
                  >
                    <span>{FOOTER_COPY.ctaLabel}</span>
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                    >
                      <path d="M3 8h10" />
                      <path d="M9 4l4 4-4 4" />
                    </svg>
                  </MagneticButton>
                </div>
              </div>
            </div>

            {/* Area B — Large Interactive Motion Brew Globe Centerpiece */}
            <PsnGlobeCard />
          </div>

          {/* Area C — Minimal Footer Navigation & Copyright */}
          <div className="mt-10 flex flex-col gap-5 border-t border-[#F4F5F0]/[0.09] pt-7 sm:mt-12 sm:flex-row sm:items-center sm:justify-between sm:pt-8 lg:mt-14">
            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-7 gap-y-2.5 sm:gap-x-9">
              {FOOTER_NAV_LINKS.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  data-footer-nav-link
                  className="font-display text-[0.9rem] font-medium tracking-[-0.01em] text-[#EDF2DC]/74 outline-none transition-colors duration-200 hover:text-[#B7FF00] focus-visible:text-[#B7FF00] focus-visible:underline focus-visible:underline-offset-4"
                >
                  {link.label}
                </a>
              ))}

              {FOOTER_SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-display text-[0.9rem] font-medium tracking-[-0.01em] text-[#EDF2DC]/58 outline-none transition-colors duration-200 hover:text-[#B7FF00] focus-visible:text-[#B7FF00]"
                >
                  {social.label}
                </a>
              ))}
            </nav>

            <p className="font-sans text-[0.82rem] tracking-[0.005em] text-[#EDF2DC]/46">
              {FOOTER_COPY.copyright}
            </p>
          </div>
        </motion.div>
      </div>
    </footer>
  );
}

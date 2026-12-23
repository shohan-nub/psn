"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Logo } from "@/components/brand/Logo";
import { BlurText } from "@/components/reactbits/BlurText";
import { Navbar } from "@/components/site/Navbar";
import { ArrowUpRight, PlayIcon } from "@/components/ui/icons";
import { PSN_DURATION, PSN_GSAP_EASE } from "@/lib/motion";
import { HeroBackground } from "./HeroBackground";

gsap.registerPlugin(useGSAP);

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const mm = gsap.matchMedia();

      mm.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
        },
        (ctx) => {
          const { motion } = ctx.conditions as { motion: boolean };

          if (!motion) {
            gsap.set(q("[data-reveal], [data-nav-reveal], [data-word], [data-hero-ring]"), {
              autoAlpha: 1,
              clearProps: "transform,filter",
            });
            return;
          }

          /* --------- Coordinated entrance (ring + nav + logo + headline + CTAs) --------- */
          const tl = gsap.timeline({ defaults: { ease: PSN_GSAP_EASE.out } });

          tl.fromTo(
            q("[data-hero-ring]"),
            { autoAlpha: 0, scale: 0.94 },
            {
              autoAlpha: 1,
              scale: 1,
              duration: PSN_DURATION.slow + 0.15,
              clearProps: "transform",
            },
            0.02,
          )
            .fromTo(
              q("[data-nav-reveal]"),
              { autoAlpha: 0, y: -8 },
              {
                autoAlpha: 1,
                y: 0,
                duration: PSN_DURATION.base,
                stagger: 0.032,
                clearProps: "transform",
              },
              0.06,
            )
            .fromTo(
              q("[data-hero-logo]"),
              { autoAlpha: 0, y: 8 },
              {
                autoAlpha: 1,
                y: 0,
                duration: PSN_DURATION.base,
                clearProps: "transform",
              },
              0.12,
            )
            .fromTo(
              q("[data-word]"),
              { autoAlpha: 0, yPercent: 24 },
              {
                autoAlpha: 1,
                yPercent: 0,
                duration: PSN_DURATION.entrance,
                stagger: 0.032,
                clearProps: "transform",
              },
              0.18,
            )
            .fromTo(
              q("[data-hero-cta]"),
              { autoAlpha: 0, y: 10 },
              {
                autoAlpha: 1,
                y: 0,
                duration: PSN_DURATION.base,
                stagger: 0.05,
                clearProps: "transform",
              },
              0.46,
            );
        },
      );

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      aria-labelledby="hero-heading"
      className="relative isolate flex min-h-[100svh] w-full flex-col overflow-hidden"
    >
      {/* Autonomous ChromaWaves background + interactive 3D Liquid Glass Ring */}
      <HeroBackground />

      {/* Minimal floating container-less navbar */}
      <Navbar />

      {/* Hero content centered inside the hollow core of the 3D liquid-glass ring */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-6 pb-4 pt-12 sm:pt-14">
        <div
          data-hero-content
          className="flex w-full max-w-[250px] flex-col items-center text-center sm:max-w-[430px] md:max-w-[460px] lg:max-w-[480px] xl:max-w-[530px]"
        >
          <div data-hero-logo data-reveal>
            <Logo size="lg" />
          </div>

          <h1
            id="hero-heading"
            className="mt-4 font-display text-[clamp(1.24rem,4.9vw,1.5rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F7F9F4] [text-shadow:0_2px_28px_rgb(3_9_3/0.9)] sm:mt-6 sm:text-[clamp(2.15rem,4.4vw,2.55rem)] sm:leading-[1.04] lg:text-[2.55rem] xl:text-[2.95rem]"
          >
            <BlurText text="Video Ads & Campaigns" className="block" />
            <BlurText text="That Bring Brands" className="block" />
            <span className="block">
              <span data-word className="inline-block">
                <span
                  data-text="Closer."
                  className="text-shine inline-block pr-[0.14em] font-serif font-semibold italic tracking-[-0.015em]"
                >
                  Closer.
                </span>
              </span>
            </span>
          </h1>

          {/* Clean, normal CTA buttons (no magnet, no cursor tracking, no excessive glow) */}
          <div className="mt-5 flex items-center gap-2.5 sm:mt-8 sm:gap-4">
            <a
              href="#contact"
              data-hero-cta
              data-reveal
              className="inline-flex h-10 items-center gap-2 rounded-full bg-cream pl-3.5 pr-1 text-[0.76rem] font-semibold tracking-[-0.01em] text-ink shadow-[0_8px_24px_-8px_rgb(0_0_0/0.7)] outline-none transition-colors duration-200 hover:bg-white focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-[#030903] sm:h-[3.35rem] sm:gap-3.5 sm:pl-6 sm:pr-2 sm:text-[0.92rem]"
            >
              Start a Project
              <span className="grid size-7 place-items-center rounded-full bg-ink text-lime sm:size-10">
                <ArrowUpRight className="size-3 sm:size-4" />
              </span>
            </a>

            <button
              type="button"
              data-hero-cta
              data-reveal
              aria-label="Play showreel"
              className="grid size-10 place-items-center rounded-full border border-white/55 bg-[#030903]/45 text-[#F7F9F4] shadow-[0_8px_24px_-8px_rgb(0_0_0/0.7)] backdrop-blur-md outline-none transition-colors duration-200 hover:border-white/85 hover:bg-[#071607]/65 focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-[#030903] sm:size-[3.35rem]"
            >
              <PlayIcon className="ml-0.5 size-3 sm:size-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

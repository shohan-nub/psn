import type { CSSProperties } from "react";
import { Logo } from "@/components/brand/Logo";
import { BlurText } from "@/components/reactbits/BlurText";
import { Navbar } from "@/components/site/Navbar";
import { ArrowUpRight } from "@/components/ui/icons";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { HeroBackground } from "./HeroBackground";
import { HeroScrollIndicator } from "./HeroScrollIndicator";
import { HeroShowreelTrigger } from "./HeroShowreelTrigger";

export interface HeroProps {
  backgroundMedia?: ResolvedSlotMedia | null;
  showreelMedia?: ResolvedSlotMedia | null;
  logoSrc?: string | null;
}

export function Hero({
  backgroundMedia = null,
  showreelMedia = null,
  logoSrc = null,
}: HeroProps = {}) {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative isolate z-10 flex min-h-[100svh] w-full flex-col overflow-hidden"
    >
      {/* Autonomous ChromaWaves background + optional CMS background + interactive 3D Liquid Glass Ring */}
      <HeroBackground backgroundMedia={backgroundMedia} />

      {/* Minimal floating container-less navbar */}
      <Navbar logoSrc={logoSrc} />

      {/* Hero content centered inside the hollow core of the 3D liquid-glass ring */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-6 pb-20 pt-12 sm:pb-24 sm:pt-14">
        <div
          data-hero-content
          className="flex w-full max-w-[250px] flex-col items-center text-center sm:max-w-[430px] md:max-w-[460px] lg:max-w-[480px] xl:max-w-[530px]"
        >
          <div data-hero-logo>
            <Logo size="lg" src={logoSrc} />
          </div>

          <h1
            id="hero-heading"
            className="mt-4 font-display text-[clamp(1.24rem,4.9vw,1.5rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#F7F9F4] [text-shadow:0_2px_28px_rgb(3_9_3/0.9)] sm:mt-6 sm:text-[clamp(2.15rem,4.4vw,2.55rem)] sm:leading-[1.04] lg:text-[2.55rem] xl:text-[2.95rem]"
          >
            <BlurText text="Video Ads & Campaigns" className="block" startIndex={0} />
            <BlurText text="That Bring Brands" className="block" startIndex={4} />
            <span className="block">
              <span
                data-word
                style={{ "--word-i": 7 } as CSSProperties}
                className="inline-block"
              >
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
              style={{ "--cta-i": 0 } as CSSProperties}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-cream pl-3.5 pr-1 text-[0.76rem] font-semibold tracking-[-0.01em] text-ink shadow-[0_8px_24px_-8px_rgb(0_0_0/0.7)] outline-none transition-colors duration-200 hover:bg-white focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-[#030903] sm:h-[3.35rem] sm:gap-3.5 sm:pl-6 sm:pr-2 sm:text-[0.92rem]"
            >
              Start a Project
              <span className="grid size-7 place-items-center rounded-full bg-ink text-lime sm:size-10">
                <ArrowUpRight className="size-3 sm:size-4" />
              </span>
            </a>

            <HeroShowreelTrigger
              media={showreelMedia}
              style={{ "--cta-i": 1 } as CSSProperties}
            />
          </div>
        </div>
      </div>

      {/* Lightweight mouse-scroll indicator centered near the bottom of Hero */}
      <HeroScrollIndicator />
    </section>
  );
}

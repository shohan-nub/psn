import { Hero } from "@/components/hero/Hero";
import { PortfolioShowcase } from "@/components/sections/PortfolioShowcase";
import { StudioCapabilities } from "@/components/sections/StudioCapabilities";
import { TransitionMetrics } from "@/components/sections/TransitionMetrics";
import { WhatWeCreate } from "@/components/sections/WhatWeCreate";
import { UnifiedPrismBackdrop } from "@/components/site/UnifiedPrismBackdrop";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col bg-[#F4F5F0] text-[#030903]">
      {/* Dark forest-green PrismFlow zone transitioning smoothly into soft ash */}
      <div
        data-dark-to-light-zone
        className="relative isolate w-full bg-[#030903]"
      >
        <UnifiedPrismBackdrop />
        <Hero />
        <TransitionMetrics />
        <WhatWeCreate />
      </div>

      {/* Permanent soft ash/white surface (#F4F5F0 / #EAEDE5) for all subsequent
          sections (Capabilities, Portfolio Showcase, About, Contact, Footer) */}
      <div
        data-light-canvas
        className="psn-light-canvas relative z-10 w-full flex-1"
      >
        <StudioCapabilities />
        <PortfolioShowcase />
      </div>
    </main>
  );
}

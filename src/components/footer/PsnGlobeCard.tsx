"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { FOOTER_COPY } from "@/data/footer";
import { cn } from "@/lib/cn";
import { useHydratedReducedMotion, useNearViewport } from "@/lib/motion";

const PsnGlobeCanvas = dynamic(
  () =>
    import("@/components/footer/PsnGlobeCanvas").then((m) => m.PsnGlobeCanvas),
  { ssr: false },
);

export interface PsnGlobeCardProps {
  className?: string;
}

/**
 * Large architectural Globe centerpiece card for the PSN Studio footer, built
 * on Motion Brew's `GlobeCard`. Defers loading Three.js and creating the WebGL
 * renderer until the footer approaches the viewport (`650px` rootMargin) so
 * above-the-fold Hero load performance remains completely untouched.
 */
export function PsnGlobeCard({ className }: PsnGlobeCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const nearViewport = useNearViewport(cardRef, "650px 0px");
  const still = useHydratedReducedMotion();

  return (
    <div
      ref={cardRef}
      data-footer-globe-card
      className={cn(
        "relative min-h-[360px] w-full overflow-hidden rounded-[26px] border border-[#24500B]/60 bg-[#030903] shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_28px_64px_-34px_rgba(0,0,0,0.7)] sm:min-h-[440px] sm:rounded-[32px] lg:min-h-[540px] xl:min-h-[570px]",
        className,
      )}
    >
      {/* Restrained botanical horizon depth glow behind the rising 3D globe */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[72%]"
        style={{
          background:
            "radial-gradient(72% 84% at 50% 100%, rgba(183, 255, 0, 0.14) 0%, rgba(36, 80, 11, 0.24) 42%, rgba(7, 22, 7, 0) 78%)",
        }}
      />

      {/* Lazy-mounted Three.js dotted globe canvas */}
      {nearViewport && <PsnGlobeCanvas still={still} />}

      {/* Quiet architectural top bar inside the Globe frame */}
      <div className="pointer-events-none relative z-10 flex items-center justify-between gap-4 px-6 pt-5 sm:px-7 sm:pt-6">
        <span className="inline-flex items-center gap-2 font-display text-[0.66rem] font-semibold uppercase tracking-[0.22em] text-[#EDF2DC]/70">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#B7FF00]"
          />
          {FOOTER_COPY.globeEyebrow}
        </span>

        {!still && (
          <span className="hidden font-sans text-[0.74rem] tracking-[0.02em] text-[#EDF2DC]/42 sm:inline">
            {FOOTER_COPY.globeHint}
          </span>
        )}
      </div>
    </div>
  );
}

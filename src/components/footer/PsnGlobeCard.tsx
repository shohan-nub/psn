"use client";

import * as React from "react";
import dynamic from "next/dynamic";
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
 * Borderless, full-width 3D Globe environment seamlessly blended into the
 * `#030903` footer surface (zero rectangular card borders, zero outlines,
 * zero overlay labels). Lazily hydrates Three.js only when approaching the
 * viewport so Hero cold-start performance remains completely untouched.
 */
export function PsnGlobeCard({ className }: PsnGlobeCardProps) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const nearViewport = useNearViewport(stageRef, "650px 0px");
  const still = useHydratedReducedMotion();

  return (
    <div
      ref={stageRef}
      data-footer-globe-stage
      className={cn(
        "relative h-[340px] w-full overflow-hidden bg-[#030903] sm:h-[420px] lg:h-[500px] xl:h-[540px]",
        className,
      )}
    >
      {/* Subtle seamless botanical horizon glow blended directly into #030903 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%]"
        style={{
          background:
            "radial-gradient(58% 78% at 50% 100%, rgba(183, 255, 0, 0.11) 0%, rgba(20, 45, 11, 0.24) 44%, rgba(3, 9, 3, 0) 76%)",
        }}
      />

      {/* Lazy-mounted Three.js dotted globe canvas centered tightly in #030903 to eliminate empty corner pixel fill */}
      <div className="relative mx-auto h-full w-full max-w-[960px]">
        {nearViewport && <PsnGlobeCanvas still={still} />}
      </div>

      {/* Seamless lower dissolve into the continuous #030903 footer surface */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#030903] via-[#030903]/55 to-transparent"
      />
    </div>
  );
}

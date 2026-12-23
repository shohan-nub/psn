"use client";

import { LiquidGlassRing } from "./LiquidGlassRing";

/**
 * Hero-specific optical layers sitting transparently over the page's single
 * unified `PrismFlow` backdrop:
 *
 *  1. Soft dark readability calm behind the top navbar & inside the hollow
 *     ring center (fading cleanly to transparent well before the section edge
 *     so there is zero visible horizontal cut between sections).
 *  2. Standalone interactive 3D `LiquidGlassRing` WebGL sculpture — the ONLY
 *     interactive visual element responding smoothly to mouse and mobile touch.
 */
export function HeroBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* Soft dark readability calm behind the top navbar & inside the hollow ring center */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#030903]/85 via-[#030903]/40 to-transparent" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(36% 40% at 50% 53%, rgb(3 9 3 / 0.76) 0%, rgb(3 9 3 / 0.42) 55%, transparent 100%)",
        }}
      />

      {/* Standalone interactive 3D Liquid Glass Ring sculpture */}
      <div data-hero-ring className="pointer-events-none absolute inset-0 origin-center">
        <LiquidGlassRing speed={0.34} interactiveStrength={0.72} />
      </div>
    </div>
  );
}

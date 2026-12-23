"use client";

import * as React from "react";
import { PrismFlow } from "@/components/prism-flow";
import { PRISM_COVER_EVENT } from "@/lib/motion";

const PSN_PRISM_COLORS: [string, string, string, string] = [
  "#071607",
  "#142D0B",
  "#B7FF00",
  "#D5FF69",
];

/**
 * Single shared, continuous Motion Brew `PrismFlow` backdrop spanning the
 * entire Hero + Transition Metrics + Spatial Gallery experience.
 *
 * Uses a viewport-sized sticky stage inside the full-section track so the
 * WebGL light waves flow continuously across sections with zero seam, zero
 * restart, zero black divider, and zero user pointer tracking (`interactive={false}`).
 * Automatically pauses its WebGL draw loop whenever the opaque `#F4F5F0`
 * gallery surface fully covers the viewport.
 */
export function UnifiedPrismBackdrop() {
  const [covered, setCovered] = React.useState(false);

  React.useEffect(() => {
    const onCover = (e: Event) => {
      const next = Boolean((e as CustomEvent<{ covered?: boolean }>).detail?.covered);
      setCovered((prev) => (prev === next ? prev : next));
    };
    window.addEventListener(PRISM_COVER_EVENT, onCover);
    return () => window.removeEventListener(PRISM_COVER_EVENT, onCover);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-unified-prism
      className="pointer-events-none absolute inset-0 -z-20"
    >
      <div className="sticky top-0 h-[100svh] w-full overflow-hidden bg-[#030903]">
        <PrismFlow
          background="#030903"
          colors={PSN_PRISM_COLORS}
          speed={0.62}
          width={2.6}
          spread={1.25}
          warp={0.78}
          intensity={0.82}
          grain={0.55}
          echo={false}
          interactive={false}
          paused={covered}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      </div>
    </div>
  );
}

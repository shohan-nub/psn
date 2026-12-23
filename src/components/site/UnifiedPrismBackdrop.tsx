import { PrismFlow } from "@/components/prism-flow";

const PSN_PRISM_COLORS: [string, string, string, string] = [
  "#071607",
  "#142D0B",
  "#B7FF00",
  "#D5FF69",
];

/**
 * Single shared, viewport-locked Motion Brew `PrismFlow` backdrop spanning the
 * entire Hero + Transition Metrics + Spatial Gallery experience.
 *
 * Uses `position: fixed; inset: 0` (instead of `position: sticky`) inside the
 * `z-10` dark-to-light stacking context so the background NEVER shifts, drifts,
 * unsticks, or jumps during rapid scrolling, GSAP pinning, or pin-spacer
 * updates. Automatically pauses WebGL rendering off-screen (by observing
 * `[data-dark-to-light-zone]`), when covered by opaque `#F4F5F0`, and during
 * high-velocity scroll flicks — resuming smoothly without resetting phase.
 */
export function UnifiedPrismBackdrop() {
  return (
    <div
      aria-hidden="true"
      data-unified-prism
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#030903]"
    >
      <PrismFlow
        background="#030903"
        colors={PSN_PRISM_COLORS}
        speed={0.56}
        width={2.6}
        spread={1.25}
        warp={0.78}
        intensity={0.82}
        grain={0.55}
        echo={false}
        interactive={false}
        listenCoverEvent={true}
        observeZoneSelector="[data-dark-to-light-zone]"
        stabilizeOnFastScroll={true}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}

import { PrismFlow } from "@/components/prism-flow";

const PSN_PRISM_COLORS: [string, string, string, string] = [
  "#071607",
  "#142D0B",
  "#B7FF00",
  "#D5FF69",
];

export interface UnifiedPrismBackdropProps {
  /**
   * Consolidate the Hero 3D Liquid Glass Ring into PrismFlow's single shared
   * WebGL context & single animation loop (true by default when no CMS
   * `hero.background_visual` layers between PrismFlow and the Ring).
   */
  enableHeroRing?: boolean;
}

/**
 * Single shared, viewport-locked Motion Brew `PrismFlow` backdrop spanning the
 * entire Hero + Transition Metrics + Spatial Gallery experience.
 *
 * Uses ONE WebGL context and ONE `requestAnimationFrame` loop to render both
 * PrismFlow and (when enabled) the interactive 3D Liquid Glass Ring, pausing
 * off-screen, when covered by `#F4F5F0`, and during fast scroll flicks.
 */
export function UnifiedPrismBackdrop({
  enableHeroRing = true,
}: UnifiedPrismBackdropProps = {}) {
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
        enableHeroRing={enableHeroRing}
        heroRingSpeed={0.3}
        heroRingInteractiveStrength={0.44}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}

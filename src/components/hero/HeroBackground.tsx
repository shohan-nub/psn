import dynamic from "next/dynamic";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { CmsMediaView } from "@/components/cms/CmsMediaView";

const StandaloneLiquidGlassRing = dynamic(
  () => import("./LiquidGlassRing").then((m) => m.LiquidGlassRing),
);

interface HeroBackgroundProps {
  backgroundMedia?: ResolvedSlotMedia | null;
}

/**
 * Hero-specific optical layers sitting over the page's unified WebGL backdrop.
 *
 * - Default (no CMS Hero background override): the 3D Liquid Glass Ring and
 *   readability calm are rendered directly inside `UnifiedPrismBackdrop`'s
 *   single shared WebGL context (1 WebGL context, 1 rAF loop, zero overlap).
 * - CMS Override (`hero.background_visual` assigned): layers the CMS image or
 *   video cleanly behind the readability veil and mounts the standalone
 *   `LiquidGlassRing` on top.
 */
export function HeroBackground({ backgroundMedia }: HeroBackgroundProps = {}) {
  if (!backgroundMedia) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {/* Optional CMS-managed Hero Background Image or Video */}
      <div
        data-hero-cms-background
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <CmsMediaView
          media={backgroundMedia}
          alt="PSN Studio Hero Background"
          loading="eager"
          data-cms-slot="hero.background_visual"
          className="size-full object-cover object-center opacity-75"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#030903]/55 via-[#030903]/28 to-[#030903]/85" />
      </div>

      {/* Soft dark readability calm behind the top navbar & inside the hollow ring center */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#030903]/85 via-[#030903]/40 to-transparent" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(36% 40% at 50% 53%, rgb(3 9 3 / 0.76) 0%, rgb(3 9 3 / 0.42) 55%, transparent 100%)",
        }}
      />

      {/* Standalone interactive 3D Liquid Glass Ring sculpture layered over CMS media */}
      <div
        data-hero-ring
        className="pointer-events-none absolute inset-0 origin-center"
      >
        <StandaloneLiquidGlassRing speed={0.3} interactiveStrength={0.44} />
      </div>
    </div>
  );
}

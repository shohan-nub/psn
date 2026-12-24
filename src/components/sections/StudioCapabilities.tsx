"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { scheduleIdleTask, useNearViewport } from "@/lib/motion";
import { prefetchModuleOnce } from "@/lib/webgl";

/**
 * Exact-height matte placeholder matching the 4-card Bento grid so dynamic
 * hydration produces zero layout shift (CLS = 0.000) and preserves ScrollTrigger
 * positions for lower sections.
 */
function CapabilitiesPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-1 gap-5 md:grid-cols-12 xl:gap-6"
    >
      <div className="min-h-[430px] rounded-[28px] border border-[#030903]/[0.06] bg-[#FAFBF8] sm:rounded-[32px] md:col-span-12 lg:col-span-5 lg:min-h-[464px] xl:col-span-4" />
      <div className="min-h-[430px] rounded-[28px] border border-[#142D0B]/[0.06] bg-[#EAEDE5]/72 sm:rounded-[32px] md:col-span-12 lg:col-span-7 lg:min-h-[464px] xl:col-span-8" />
      <div className="h-[640px] rounded-[28px] border border-[#030903]/[0.06] bg-[#EAEDE5]/85 sm:rounded-[32px] md:col-span-12 md:h-[500px] lg:col-span-7" />
      <div className="h-[500px] rounded-[28px] border border-[#030903]/[0.06] bg-[#FAFBF8] sm:rounded-[32px] md:col-span-12 lg:col-span-5" />
    </div>
  );
}

const loadCapabilitiesGrid = () =>
  import("@/components/sections/StudioCapabilitiesGrid");

const StudioCapabilitiesGrid = dynamic(
  () => loadCapabilitiesGrid().then((m) => m.StudioCapabilitiesGrid),
  { ssr: false, loading: () => <CapabilitiesPlaceholder /> },
);

/**
 * Lightweight viewport-gated shell for the 4 retained Motion Brew cards.
 * Prefetches ONLY the JS module on an idle slice after first user interaction
 * (strictly separate from mounting React/WebGL), then hydrates the grid only
 * as the user approaches `#capabilities`.
 */
export function StudioCapabilities({
  telemetryMedia = null,
}: {
  telemetryMedia?: ResolvedSlotMedia | null;
} = {}) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const nearViewport = useNearViewport(sectionRef, "120px 0px");

  React.useEffect(() => {
    if (nearViewport) return;
    let cancelIdle: (() => void) | null = null;
    const warmModule = () => {
      if (cancelIdle) return;
      cancelIdle = scheduleIdleTask(() => {
        cancelIdle = null;
        prefetchModuleOnce("capabilities-grid", loadCapabilitiesGrid);
      }, 600);
    };
    window.addEventListener("scroll", warmModule, { passive: true, once: true });
    window.addEventListener("pointermove", warmModule, { passive: true, once: true });
    window.addEventListener("touchstart", warmModule, { passive: true, once: true });
    return () => {
      cancelIdle?.();
      window.removeEventListener("scroll", warmModule);
      window.removeEventListener("pointermove", warmModule);
      window.removeEventListener("touchstart", warmModule);
    };
  }, [nearViewport]);

  return (
    <section
      id="capabilities"
      ref={sectionRef}
      aria-labelledby="studio-engine-heading"
      className="psn-capabilities-rise relative z-20 w-full overflow-x-clip bg-[#F4F5F0] pb-16 pt-2 text-[#030903] sm:pb-20 sm:pt-4 lg:pb-24 lg:pt-0"
    >
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10">
        {nearViewport ? (
          <StudioCapabilitiesGrid telemetryMedia={telemetryMedia} />
        ) : (
          <CapabilitiesPlaceholder />
        )}
      </div>
    </section>
  );
}

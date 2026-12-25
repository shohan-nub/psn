"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type {
  PortfolioCategory,
  PortfolioCategoryId,
  PortfolioItem,
} from "@/data/portfolio";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { useNearViewport } from "@/lib/motion";
import { prefetchModuleOnce } from "@/lib/webgl";

function PortfolioGridPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-[1460px] px-4 sm:px-6 lg:px-10 xl:px-14"
    >
      <div className="min-h-[680px] w-full rounded-[32px] bg-[#071607] shadow-[0_32px_72px_-36px_rgba(3,9,3,0.42)] sm:rounded-[36px] lg:h-[min(880px,calc(100svh-32px))] lg:rounded-[46px]" />
    </div>
  );
}

const loadPortfolioShowcaseGrid = () =>
  import("@/components/sections/PortfolioShowcaseGrid");

const PortfolioShowcaseGrid = dynamic(
  () => loadPortfolioShowcaseGrid().then((m) => m.PortfolioShowcaseGrid),
  { ssr: false, loading: () => <PortfolioGridPlaceholder /> },
);

interface PortfolioShowcaseProps {
  /** Optional props for Server Component / Admin Panel CMS injection. */
  items?: readonly PortfolioItem[];
  categories?: readonly PortfolioCategory[];
  categoryMedia?: Partial<Record<PortfolioCategoryId, ResolvedSlotMedia | null>>;
}

/**
 * Lightweight zero-GSAP shell for the Selected Work section.
 * Keeps the outer `#F4F5F0` off-white canvas cleanly visible above and below
 * the pinned `#071607` deep forest-green showcase panel.
 *
 * On desktop/tablet (>= 768px), pre-mounts the lightweight structural pin
 * stage during a calm post-Hero idle slice (`mediaReady={false}`) so the
 * GSAP `.pin-spacer` is measured off the scroll path with ZERO early image or
 * video loading; gallery images/videos hydrate strictly on `nearViewport`.
 */
export function PortfolioShowcase({
  items,
  categories,
  categoryMedia,
}: PortfolioShowcaseProps) {
  const sectionRef = React.useRef<HTMLElement>(null);
  const nearViewport = useNearViewport(sectionRef, "950px 0px");
  const [idleStructureReady, setIdleStructureReady] = React.useState(false);

  React.useEffect(() => {
    if (idleStructureReady || nearViewport) return;
    if (typeof window === "undefined" || window.innerWidth < 768) return;
    // Prefetch the chunk quietly first so the priority-20 pin setup mounts
    // immediately at 1150ms (strictly before CinematicVideoSection's priority-30
    // pin setup), avoiding a post-mount bodyResizeObserver ScrollTrigger refresh.
    const prefetchTimer = window.setTimeout(() => {
      prefetchModuleOnce("portfolio-showcase-grid", loadPortfolioShowcaseGrid);
    }, 450);
    const mountTimer = window.setTimeout(() => {
      React.startTransition(() => {
        setIdleStructureReady(true);
      });
    }, 1150);
    return () => {
      window.clearTimeout(prefetchTimer);
      window.clearTimeout(mountTimer);
    };
  }, [idleStructureReady, nearViewport]);

  const shouldMountGrid = nearViewport || idleStructureReady;

  return (
    <section
      id="work"
      ref={sectionRef}
      aria-labelledby="selected-work-heading"
      className="relative w-full overflow-x-clip bg-[#F4F5F0] pb-24 pt-16 text-[#030903] sm:pb-28 sm:pt-20 lg:pb-32 lg:pt-24"
    >
      {shouldMountGrid ? (
        <PortfolioShowcaseGrid
          items={items}
          categories={categories}
          categoryMedia={categoryMedia}
          mediaReady={nearViewport}
        />
      ) : (
        <PortfolioGridPlaceholder />
      )}
    </section>
  );
}

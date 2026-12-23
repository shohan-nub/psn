"use client";

import * as React from "react";
import type { PortfolioAspectRatio, PortfolioItem } from "@/data/portfolio";

const ASPECT_WIDTH_CLASSES: Record<PortfolioAspectRatio, string> = {
  cinema: "w-[310px] sm:w-[410px] lg:w-[485px]",
  wide: "w-[280px] sm:w-[365px] lg:w-[430px]",
  landscape: "w-[245px] sm:w-[315px] lg:w-[365px]",
  square: "w-[205px] sm:w-[250px] lg:w-[280px]",
  portrait: "w-[170px] sm:w-[205px] lg:w-[235px]",
};

interface PortfolioMediaCardProps {
  item: PortfolioItem;
  /** True when rendered inside the duplicate marquee loop track (hidden from AT). */
  decorative?: boolean;
}

/**
 * Minimal, media-first portfolio frame supporting both natural photography
 * and viewport-aware muted HTML5 video previews.
 */
export function PortfolioMediaCard({
  item,
  decorative = false,
}: PortfolioMediaCardProps) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  // Render duplicate marquee clones as crisp poster stills so Chrome never
  // spawns 12 concurrent MP4 decoders for 6 unique reels.
  const isPlayableVideo = item.type === "video" && !decorative;

  // Auto-play muted video previews only while on screen, tab visible, and motion enabled.
  React.useEffect(() => {
    if (!isPlayableVideo) return;
    const video = videoRef.current;
    if (!video) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let visible = false;
    const syncVideo = () => {
      if (visible && !document.hidden) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
        syncVideo();
      },
      { threshold: 0.12 },
    );

    io.observe(video);
    document.addEventListener("visibilitychange", syncVideo);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", syncVideo);
      video.pause();
    };
  }, [isPlayableVideo]);

  const videoSrc = item.video ?? item.src;
  const imageSrc = item.image ?? item.src;

  return (
    <article
      aria-hidden={decorative || undefined}
      data-portfolio-card={item.id}
      data-media-type={item.type}
      className={`group relative h-full shrink-0 overflow-hidden rounded-[18px] bg-[#EAEDE5] ring-1 ring-[#030903]/[0.06] sm:rounded-[22px] ${ASPECT_WIDTH_CLASSES[item.aspect]}`}
    >
      {isPlayableVideo ? (
        <video
          ref={videoRef}
          src={videoSrc}
          poster={item.image}
          muted
          loop
          playsInline
          preload="none"
          className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
        />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={imageSrc}
          alt={decorative ? "" : `${item.title} — ${item.category}`}
          loading="eager"
          decoding="async"
          fetchPriority="low"
          draggable={false}
          className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
        />
      )}

      {/* Subtle natural bottom gradient that appears gently on hover for minimal caption legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#030903]/72 via-[#030903]/22 to-transparent opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100"
      />

      {/* Whisper-minimal top-right video reel indicator */}
      {item.type === "video" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#030903]/45 px-2.5 py-1 text-[0.65rem] font-medium uppercase tracking-[0.14em] text-[#F4F5F0] backdrop-blur-sm"
        >
          <span className="size-1.5 rounded-full bg-[#B7FF00]" />
          Reel
        </span>
      )}

      {/* Minimal editorial metadata revealed cleanly on hover */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 opacity-0 translate-y-1.5 transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100">
        <div className="min-w-0">
          <p className="truncate font-display text-[0.95rem] font-semibold tracking-[-0.02em] text-[#F4F5F0]">
            {item.title}
          </p>
          <p className="truncate font-sans text-[0.72rem] uppercase tracking-[0.14em] text-[#D5FF69]/90">
            {item.category}
          </p>
        </div>
        {item.year && (
          <span className="shrink-0 font-sans text-[0.7rem] tabular-nums text-[#F4F5F0]/75">
            {item.year}
          </span>
        )}
      </div>
    </article>
  );
}

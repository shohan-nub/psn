"use client";

import * as React from "react";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { useHydratedReducedMotion } from "@/lib/motion";

export interface CmsMediaViewProps {
  media: ResolvedSlotMedia | null | undefined;
  alt: string;
  className?: string;
  objectPosition?: string;
  loading?: "eager" | "lazy";
  /** Optional explicit poster override (e.g. `cinematic_video.video_poster`). */
  posterOverride?: string | null;
  /** Optional fallback image URL if the assigned CMS media fails to load. */
  fallbackImageSrc?: string | null;
  /** Disable autoplay (e.g. inside tiny thumbnails). Default true for public videos. */
  autoPlay?: boolean;
  /** Optional data attributes for diagnostic verification. */
  "data-cms-slot"?: string;
}

/**
 * Unified public Image/Video renderer for CMS-controlled visual slots.
 *
 * - Images: renders crisp `object-cover` imagery with graceful fallback.
 * - Videos: renders autoplay, muted, loop, playsInline H.264 MP4 with poster
 *   and IntersectionObserver viewport gating so offscreen videos pause without
 *   resetting `currentTime` and ordinary React re-renders never restart playback.
 */
export const CmsMediaView = React.memo(function CmsMediaView({
  media,
  alt,
  className = "size-full object-cover",
  objectPosition = "50% 50%",
  loading = "lazy",
  posterOverride,
  fallbackImageSrc,
  autoPlay = true,
  "data-cms-slot": dataCmsSlot,
}: CmsMediaViewProps) {
  const still = useHydratedReducedMotion();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const activeSrc = media?.src ?? null;
  const hasFailed = activeSrc !== null && failedSrc === activeSrc;

  // Viewport-gated continuous playback (never resets currentTime on pause/re-render)
  React.useEffect(() => {
    if (!media || media.kind !== "video" || hasFailed || !autoPlay) return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;

    if (still) {
      video.pause();
      return;
    }

    let inRange = false;

    const tryPlay = () => {
      if (!inRange) return;
      if (video.paused) {
        const p = video.play();
        if (p !== undefined) {
          p.catch(() => {
            // Silently ignore autoplay policy blocks
          });
        }
      }
    };

    const onCanPlay = () => tryPlay();
    video.addEventListener("loadedmetadata", onCanPlay);
    video.addEventListener("canplay", onCanPlay);

    if (typeof IntersectionObserver === "undefined") {
      inRange = true;
      tryPlay();
      return () => {
        video.removeEventListener("loadedmetadata", onCanPlay);
        video.removeEventListener("canplay", onCanPlay);
      };
    }

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        inRange = visible;
        if (visible) {
          tryPlay();
        } else if (!video.paused) {
          video.pause();
        }
      },
      { rootMargin: "220px 0px", threshold: 0.01 },
    );

    io.observe(video);

    return () => {
      io.disconnect();
      video.removeEventListener("loadedmetadata", onCanPlay);
      video.removeEventListener("canplay", onCanPlay);
    };
  }, [media, hasFailed, autoPlay, still]);

  const safeFallback = fallbackImageSrc ?? media?.fallbackSrc ?? null;

  if (!media || hasFailed) {
    if (!safeFallback) return null;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={safeFallback}
        alt={alt}
        loading={loading}
        decoding="async"
        draggable={false}
        data-cms-slot={dataCmsSlot}
        data-cms-kind="image-fallback"
        style={{ objectPosition }}
        className={className}
      />
    );
  }

  if (media.kind === "video") {
    const poster = posterOverride ?? media.poster ?? undefined;
    return (
      <video
        ref={videoRef}
        src={media.src}
        poster={poster}
        autoPlay={autoPlay && !still}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={alt}
        data-cms-slot={dataCmsSlot}
        data-cms-kind="video"
        onError={() => setFailedSrc(media.src)}
        style={{ objectPosition }}
        className={className}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={media.src}
      alt={alt}
      loading={loading}
      decoding="async"
      draggable={false}
      data-cms-slot={dataCmsSlot}
      data-cms-kind="image"
      onError={() => setFailedSrc(media.src)}
      style={{ objectPosition }}
      className={className}
    />
  );
});

"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";

const DEFAULT_LOGO_SRC = "/brand/psn-studio-logo.png";

type LogoProps = {
  /** `sm` for the navbar, `lg` for the hero center. */
  size?: "sm" | "lg";
  /** Set true when already wrapped inside an aria-labeled link. */
  decorative?: boolean;
  /** Optional CMS-managed logo URL (falls back safely to the bundled asset). */
  src?: string | null;
  className?: string;
};

/**
 * Official PSN Studio logo asset (731×258 lossless transparent PNG extracted
 * directly from the brand master, preserving exact proportions and colors).
 * Supports CMS image replacement via `footer.official_logo` with instant
 * fallback to the bundled brand asset if unavailable.
 */
export function Logo({
  size = "sm",
  decorative = false,
  src,
  className,
}: LogoProps) {
  const lg = size === "lg";
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const customSrc = src && src !== DEFAULT_LOGO_SRC && failedSrc !== src ? src : null;

  const sharedClass = cn(
    "block w-auto shrink-0 select-none object-contain",
    lg ? "h-[36px] sm:h-[46px] lg:h-[50px]" : "h-[26px] sm:h-[30px]",
    className,
  );

  if (customSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={customSrc}
        alt={decorative ? "" : "PSN Studio"}
        width={731}
        height={258}
        loading="eager"
        decoding="async"
        data-cms-slot="footer.official_logo"
        onError={() => setFailedSrc(customSrc)}
        className={sharedClass}
      />
    );
  }

  return (
    <Image
      src={DEFAULT_LOGO_SRC}
      alt={decorative ? "" : "PSN Studio"}
      width={731}
      height={258}
      sizes={
        lg
          ? "(min-width: 1024px) 142px, (min-width: 640px) 131px, 102px"
          : "(min-width: 640px) 85px, 74px"
      }
      quality={95}
      priority={lg}
      loading="eager"
      fetchPriority={lg ? "high" : "auto"}
      className={sharedClass}
    />
  );
}

import Image from "next/image";
import { cn } from "@/lib/cn";

type LogoProps = {
  /** `sm` for the navbar, `lg` for the hero center. */
  size?: "sm" | "lg";
  /** Set true when already wrapped inside an aria-labeled link. */
  decorative?: boolean;
  className?: string;
};

/**
 * Official PSN Studio logo asset (731×258 lossless transparent PNG extracted
 * directly from the brand master, preserving exact proportions and colors).
 */
export function Logo({ size = "sm", decorative = false, className }: LogoProps) {
  const lg = size === "lg";

  return (
    <Image
      src="/brand/psn-studio-logo.png"
      alt={decorative ? "" : "PSN Studio"}
      width={731}
      height={258}
      sizes={lg ? "(min-width: 1024px) 142px, (min-width: 640px) 131px, 102px" : "(min-width: 640px) 85px, 74px"}
      quality={95}
      priority={lg}
      loading="eager"
      fetchPriority={lg ? "high" : "auto"}
      className={cn(
        "block w-auto shrink-0 select-none object-contain",
        lg ? "h-[36px] sm:h-[46px] lg:h-[50px]" : "h-[26px] sm:h-[30px]",
        className,
      )}
    />
  );
}

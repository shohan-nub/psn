import * as React from "react";
import { cn } from "@/lib/cn";

export interface PixelPhoneFrameProps {
  children?: React.ReactNode;
  /** Outer device container sizing & placement classes. */
  className?: string;
  /** Inner screen surface background/layout classes. */
  screenClassName?: string;
  /** Render the subtle bottom home indicator bar (for full-height standalone phones). */
  showHomeIndicator?: boolean;
}

/**
 * Reusable iPhone device frame extracted directly from Motion Brew's
 * `PixelFeatureCard` component (hardware side buttons, `#071607` forest-ink
 * chassis, subtle `#D5FF69` rim catch, Dynamic Island pill, and clipped screen).
 *
 * Kept completely stationary with zero hover lift, tilt, or floating motion.
 */
export function PixelPhoneFrame({
  children,
  className,
  screenClassName,
  showHomeIndicator = false,
}: PixelPhoneFrameProps) {
  return (
    <div className={cn("relative select-none", className)}>
      {/* Hardware side buttons (exact Motion Brew PixelFeatureCard geometry) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3px] top-28 h-8 w-[3px] rounded-l-full bg-[#071607]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3px] top-40 h-14 w-[3px] rounded-l-full bg-[#071607]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[3px] top-36 h-20 w-[3px] rounded-r-full bg-[#071607]"
      />

      {/* Outer device bezel */}
      <div className="relative size-full rounded-[46px] bg-[#071607] p-[9px] ring-1 ring-[#D5FF69]/20 shadow-[0_28px_56px_-28px_rgba(3,9,3,0.45)]">
        {/* Clipped display surface */}
        <div
          className={cn(
            "relative size-full overflow-hidden rounded-[38px] bg-[#FAFBF8]",
            screenClassName,
          )}
        >
          {/* Dynamic Island */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-2.5 z-20 flex h-7 w-[88px] -translate-x-1/2 items-center justify-end rounded-full bg-[#071607] pr-2.5"
          >
            <span className="size-2.5 rounded-full bg-[#142D0B] ring-2 ring-[#030903]" />
          </span>

          {children}

          {showHomeIndicator && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-1/2 z-20 h-[4px] w-[104px] -translate-x-1/2 rounded-full bg-[#030903]/18"
            />
          )}
        </div>
      </div>
    </div>
  );
}

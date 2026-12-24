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
  /**
   * Optional chassis finish. `"default"` preserves the original Motion Brew
   * light-surface frame; `"dark-surface"` uses a deep `#030903` matte chassis
   * and satin rim highlight so the full hardware silhouette reads crisply on
   * deep forest-green (`#071607`) panels.
   */
  chassisTone?: "default" | "dark-surface";
}

/**
 * Reusable iPhone device frame extracted directly from Motion Brew's
 * `PixelFeatureCard` component (hardware side buttons, forest-ink chassis,
 * subtle rim catch, Dynamic Island pill, and clipped screen).
 *
 * Kept completely stationary with zero hover lift, tilt, or floating motion.
 */
export function PixelPhoneFrame({
  children,
  className,
  screenClassName,
  showHomeIndicator = false,
  chassisTone = "default",
}: PixelPhoneFrameProps) {
  const isDarkSurface = chassisTone === "dark-surface";

  return (
    <div className={cn("relative select-none", className)}>
      {/* Hardware side buttons (exact Motion Brew PixelFeatureCard geometry) */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -left-[3px] top-[18%] h-[5.2%] w-[3px] rounded-l-full",
          isDarkSurface
            ? "bg-[#1A3510] ring-1 ring-[#F4F5F0]/10"
            : "bg-[#071607]",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -left-[3px] top-[26%] h-[9%] w-[3px] rounded-l-full",
          isDarkSurface
            ? "bg-[#1A3510] ring-1 ring-[#F4F5F0]/10"
            : "bg-[#071607]",
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-[3px] top-[23%] h-[13%] w-[3px] rounded-r-full",
          isDarkSurface
            ? "bg-[#1A3510] ring-1 ring-[#F4F5F0]/10"
            : "bg-[#071607]",
        )}
      />

      {/* Outer device bezel */}
      <div
        className={cn(
          "relative size-full",
          isDarkSurface
            ? "rounded-[52px] bg-[#030903] p-[10px] ring-1 ring-[#F4F5F0]/18 shadow-[0_34px_74px_-24px_rgba(0,0,0,0.84),inset_0_1px_0_rgba(244,245,240,0.12)]"
            : "rounded-[46px] bg-[#071607] p-[9px] ring-1 ring-[#D5FF69]/20 shadow-[0_28px_56px_-28px_rgba(3,9,3,0.45)]",
        )}
      >
        {/* Clipped display surface */}
        <div
          className={cn(
            "@container relative size-full overflow-hidden bg-[#FAFBF8]",
            isDarkSurface ? "rounded-[42px]" : "rounded-[38px]",
            screenClassName,
          )}
        >
          {/* Dynamic Island */}
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center justify-end rounded-full pr-2.5",
              isDarkSurface
                ? "h-[28px] w-[94px] bg-[#030903]"
                : "h-[26px] w-[86px] bg-[#071607]",
            )}
          >
            <span className="size-2.5 rounded-full bg-[#142D0B] ring-2 ring-[#071607]" />
          </span>

          {children}

          {showHomeIndicator && (
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute bottom-2.5 left-1/2 z-20 h-[4px] -translate-x-1/2 rounded-full bg-[#071607]/20",
                isDarkSurface ? "w-[116px]" : "w-[104px]",
              )}
            />
          )}
        </div>
      </div>
    </div>
  );
}

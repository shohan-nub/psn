"use client";

import * as React from "react";
import { X } from "lucide-react";
import { PlayIcon } from "@/components/ui/icons";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import { CmsMediaView } from "@/components/cms/CmsMediaView";

interface HeroShowreelTriggerProps {
  media?: ResolvedSlotMedia | null;
  style?: React.CSSProperties;
}

/**
 * Interactive wrapper for the existing Hero Play Showreel button.
 * Preserves the exact resting button design; when a showreel image or video is
 * assigned to `hero.main_hero_visual`, clicking opens a clean studio modal.
 */
export function HeroShowreelTrigger({
  media,
  style,
}: HeroShowreelTriggerProps) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function handleClick() {
    if (media) {
      setOpen(true);
      return;
    }
    const filmEl = document.getElementById("showcase-film");
    if (filmEl) {
      filmEl.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <>
      <button
        type="button"
        data-hero-cta
        style={style}
        onClick={handleClick}
        aria-label="Play showreel"
        className="grid size-10 cursor-pointer place-items-center rounded-full border border-white/55 bg-[#030903]/45 text-[#F7F9F4] shadow-[0_8px_24px_-8px_rgb(0_0_0/0.7)] backdrop-blur-md outline-none transition-colors duration-200 hover:border-white/85 hover:bg-[#071607]/65 focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-[#030903] sm:size-[3.35rem]"
      >
        <PlayIcon className="ml-0.5 size-3 sm:size-4" />
      </button>

      {open && media && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="PSN Studio Showreel"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/82 p-4 backdrop-blur-md sm:p-8"
        >
          <div className="relative w-full max-w-5xl overflow-hidden rounded-[26px] border border-white/15 bg-[#030903] shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close showreel"
              className="absolute right-4 top-4 z-20 grid size-10 cursor-pointer place-items-center rounded-full border border-white/20 bg-[#030903]/80 text-[#F7F9F4] backdrop-blur-md transition-colors hover:border-[#B7FF00] hover:text-[#B7FF00]"
            >
              <X className="size-4" />
            </button>
            <div className="aspect-video w-full bg-black">
              <CmsMediaView
                media={media}
                alt="PSN Studio Showreel"
                loading="eager"
                data-cms-slot="hero.main_hero_visual"
                className="size-full object-cover"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

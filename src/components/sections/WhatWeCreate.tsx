"use client";

import * as React from "react";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { SpatialGallery } from "@/components/spatial-gallery";
import { PRISM_COVER_EVENT, PSN_GSAP_EASE } from "@/lib/motion";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Resting clip-path insets that frame the 100% × 100svh fullscreen gallery shell
// into the exact initial center card dimensions (33.5% × 76svh, 32px radius)
// without ever triggering DOM layout reflow or WebGL canvas reallocation.
const REST_INSET_X = 0.3325; // (1 - 0.335) / 2
const REST_INSET_Y = 0.12; // (1 - 0.76) / 2
const REST_RADIUS = 32;
const FULL_RADIUS = 0;
const REST_CLIP = "inset(12% 33.25% round 32px)";

/**
 * Pure text-only frosted matte glass side card (stationary — never animated away).
 */
function MatteGlassTextCard({
  num,
  title,
  description,
  dataAttr,
  className = "",
}: {
  num: "01" | "03";
  title: string;
  description: string;
  dataAttr: "left" | "right";
  className?: string;
}) {
  return (
    <article
      data-side-card={dataAttr}
      className={`matte-glass-card relative flex flex-col justify-between overflow-hidden rounded-[28px] p-8 sm:rounded-[32px] sm:p-9 lg:p-10 xl:p-11 ${className}`}
    >
      {/* Fine satin frosted micro-grain */}
      <div
        aria-hidden="true"
        className="matte-grain pointer-events-none absolute inset-0 -z-10 opacity-[0.075] mix-blend-overlay"
      />
      {/* Subtle internal light scattering across upper frosted pane */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-1/2 bg-[radial-gradient(85%_95%_at_50%_0%,rgb(213_255_105/0.065),transparent_72%)]"
      />

      {/* Subtle editorial serif index near top (Playfair Display Italic accent) */}
      <span className="font-serif text-[4.1rem] font-medium italic leading-none tracking-[-0.03em] text-[#F7F9F4]/[0.20] sm:text-[4.65rem] xl:text-[5.25rem]">
        {num}
      </span>

      {/* Crisp Space Grotesk heading & description anchored cleanly near bottom */}
      <div className="mt-16 sm:mt-20 lg:mt-0">
        <h2 className="font-display text-[1.22rem] font-semibold uppercase tracking-[0.08em] text-[#F7F9F4] sm:text-[1.32rem] xl:text-[1.42rem]">
          {title}
        </h2>
        <p className="mt-3.5 max-w-[34ch] font-sans text-[0.95rem] leading-[1.68] text-[#F7F9F4]/74 xl:text-[1rem]">
          {description}
        </p>
      </div>
    </article>
  );
}

/**
 * Shared Spatial Gallery interior surface (soft white/ash studio environment
 * #F4F5F0 / #EAEDE5 with subtle PSN lime-green accents, natural media colors,
 * strictly non-interactive and autonomously moving).
 */
function SpatialGalleryInterior({
  desktopScaled = false,
  mounted = true,
  paused = false,
  className = "",
}: {
  desktopScaled?: boolean;
  mounted?: boolean;
  paused?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`spatial-card-ash relative h-full w-full overflow-hidden ${className}`}
    >
      {/* Soft sage-lime atmospheric perimeter accent blending cleanly into #F4F5F0 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 56% at 50% 50%, rgb(255 255 255 / 0.52) 0%, transparent 64%), radial-gradient(75% 42% at 50% 0%, rgb(183 255 0 / 0.08) 0%, transparent 66%)",
        }}
      />

      {/* Official Motion Brew Spatial Gallery — single active WebGL instance only */}
      <div
        data-gallery-scale={desktopScaled ? "" : undefined}
        className="h-full w-full origin-center"
      >
        {mounted && (
          <SpatialGallery
            theme="ash"
            paused={paused}
            interactive={false}
            drag={false}
            captureScroll={false}
            followPageScroll={false}
            parallax={0}
            caption={false}
            autoMove={true}
            speed={0.78}
            count={104}
            radius={3.55}
            core={0.69}
            spacing={0.21}
            size={0.94}
            facing="funnel"
            funnel={0.78}
            spiral={true}
            twist={0.32}
            corner={0.18}
            fog={0.8}
            className="h-full w-full"
          />
        )}
      </div>

      {/* Delicate lime-tinted top glass accent hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[18%] top-0 z-20 h-px bg-gradient-to-r from-transparent via-[#B7FF00]/55 to-transparent"
      />
    </div>
  );
}

/**
 * Monumental editorial title lockup: "Creative Craft, Engineered to Perform."
 * Space Grotesk primary display + Playfair Display Italic #B7FF00 highlight on "Perform."
 */
function CinematicTitleCopy({
  id,
  className = "",
}: {
  id?: string;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={`max-w-[16ch] text-balance font-display text-[clamp(2.2rem,5.4vw,5.1rem)] font-semibold leading-[1.03] tracking-[-0.04em] text-[#030903] ${className}`}
    >
      Creative Craft,{" "}
      <span className="block sm:inline">Engineered to </span>
      <span
        data-perform-word
        className="inline-block pr-[0.06em] font-serif font-semibold italic tracking-[-0.02em] text-[#B7FF00] [text-shadow:0_1px_1px_rgb(20_45_11/0.46),0_3px_18px_rgb(20_45_11/0.16)]"
      >
        Perform.
      </span>
    </h2>
  );
}

export function WhatWeCreate() {
  const sectionRef = useRef<HTMLElement>(null);
  const desktopStageRef = useRef<HTMLDivElement>(null);
  const mobileTitleRef = useRef<HTMLDivElement>(null);
  // Mount only ONE SpatialGallery WebGL context for the active breakpoint.
  const [isDesktop, setIsDesktop] = React.useState<boolean | null>(null);
  const [galleryPaused, setGalleryPaused] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.dispatchEvent(
        new CustomEvent(PRISM_COVER_EVENT, { detail: { covered: false } }),
      );
    };
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      // Desktop (>= 1024px) + motion enabled:
      // Single coordinated timeline (totalDuration = 2.10 across "+=210%" scroll,
      // so 1.0 timeline unit === 100svh of scroll — exact 1:1 sync with the rising cards!):
      // 1. (0.00 -> 0.84) Edge-to-edge fullscreen Spatial Gallery expansion over
      //    stationary side cards while dark PrismFlow dissolves into #F4F5F0.
      // 2. (0.84 -> 1.18) Spatial Gallery fades COMPLETELY out (opacity -> 0) behind
      //    solid #F4F5F0 veil — zero ghosted images remain (and WebGL loop pauses).
      // 3. (0.94 -> 1.38) "Creative Craft, Engineered to Perform." emerges centered
      //    and scales smoothly up (0.48 -> 1.0) on GPU transform/opacity only.
      // 4. (1.38 -> 1.98) Headline glides smoothly upward to its editorial crown
      //    directly above the 4 Motion Brew cards, holding stably to unpin at 2.10!
      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const stage = desktopStageRef.current;
          if (!stage) return;

          const q = gsap.utils.selector(stage);
          const clipFrame = q("[data-center-clip]")[0];
          const galleryScale = q("[data-gallery-scale]")[0];
          const centerShadow = q("[data-center-shadow]")[0];
          const badgeTl = q("[data-badge-tl]")[0];
          const accentTr = q("[data-accent-tr]")[0];
          const ashTransition = q("[data-ash-transition]")[0];
          const titleVeil = q("[data-title-veil]")[0];
          const titleAura = q("[data-title-aura]")[0];
          const titleWrap = q("[data-cinematic-title]")[0];
          const performWord = q("[data-perform-word]")[0];
          if (!clipFrame || !galleryScale) return;

          // Exact SSR resting state (zero flash, zero layout shift)
          const clipState = { p: 0 };
          let lastPrismCovered = false;
          let lastGalleryPaused = false;
          const applyClip = () => {
            const inv = 1 - clipState.p;
            const cx = (inv * REST_INSET_X * 100).toFixed(3);
            const cy = (inv * REST_INSET_Y * 100).toFixed(3);
            const cr = (
              REST_RADIUS -
              clipState.p * (REST_RADIUS - FULL_RADIUS)
            ).toFixed(2);
            clipFrame.style.clipPath = `inset(${cy}% ${cx}% round ${cr}px)`;
          };
          applyClip();

          gsap.set(galleryScale, {
            scale: 0.91,
            autoAlpha: 1,
            transformOrigin: "50% 50%",
            force3D: true,
          });
          if (centerShadow) {
            gsap.set(centerShadow, {
              scaleX: 1,
              scaleY: 1,
              opacity: 0.92,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }
          if (badgeTl) gsap.set(badgeTl, { x: 0, y: 0, opacity: 1, force3D: true });
          if (accentTr) gsap.set(accentTr, { x: 0, y: 0, opacity: 1, force3D: true });
          if (ashTransition) gsap.set(ashTransition, { opacity: 0 });
          if (titleVeil) gsap.set(titleVeil, { opacity: 0 });
          if (titleAura) gsap.set(titleAura, { opacity: 0, scale: 0.82, force3D: true });
          if (titleWrap) {
            gsap.set(titleWrap, {
              scale: 0.48,
              opacity: 0,
              y: 12,
              transformOrigin: "50% 50%",
              force3D: true,
            });
          }
          if (performWord) gsap.set(performWord, { opacity: 0.72, y: 4, force3D: true });

          const syncOcclusion = (timelineTime: number) => {
            // Pause PrismFlow only after rendered ashTransition covers the viewport.
            const prismCovered = timelineTime >= 0.84;
            if (prismCovered !== lastPrismCovered) {
              lastPrismCovered = prismCovered;
              window.dispatchEvent(
                new CustomEvent(PRISM_COVER_EVENT, {
                  detail: { covered: prismCovered },
                }),
              );
            }
            // Pause SpatialGallery WebGL only after autoAlpha reaches 0.
            const shouldPauseGallery = timelineTime >= 1.19;
            if (shouldPauseGallery !== lastGalleryPaused) {
              lastGalleryPaused = shouldPauseGallery;
              setGalleryPaused(shouldPauseGallery);
            }
          };

          const tl = gsap.timeline({
            onUpdate: () => syncOcclusion(tl.time()),
            onReverseComplete: () => syncOcclusion(0),
            onComplete: () => syncOcclusion(2.1),
            scrollTrigger: {
              trigger: stage,
              start: "top top",
              end: "+=210%",
              pin: true,
              scrub: 0.28,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onLeaveBack: () => syncOcclusion(0),
              onLeave: () => syncOcclusion(2.1),
            },
          });

          // --- BEAT 1 (0.00 -> 0.84): Edge-to-edge fullscreen gallery expansion ---
          tl.to(
            clipState,
            {
              p: 1,
              ease: "none",
              duration: 0.84,
              onUpdate: applyClip,
            },
            0,
          ).to(
            galleryScale,
            {
              scale: 1,
              ease: "none",
              duration: 0.84,
            },
            0,
          );

          if (centerShadow) {
            tl.to(
              centerShadow,
              {
                scaleX: 100 / 33.5,
                scaleY: 100 / 76,
                opacity: 0,
                ease: "none",
                duration: 0.84,
              },
              0,
            );
          }

          if (badgeTl) {
            tl.to(
              badgeTl,
              {
                x: () => -(stage.clientWidth * REST_INSET_X),
                y: () => -(stage.clientHeight * REST_INSET_Y),
                ease: "none",
                duration: 0.84,
              },
              0,
            );
          }
          if (accentTr) {
            tl.to(
              accentTr,
              {
                x: () => stage.clientWidth * REST_INSET_X,
                y: () => -(stage.clientHeight * REST_INSET_Y),
                ease: "none",
                duration: 0.84,
              },
              0,
            );
          }

          if (ashTransition) {
            tl.to(
              ashTransition,
              {
                opacity: 1,
                ease: "none",
                duration: 0.66,
              },
              0.15,
            );
          }

          // --- BEAT 2 (0.84 -> 1.18): Complete Spatial Gallery disappearance ---
          if (badgeTl) {
            tl.to(badgeTl, { opacity: 0, ease: PSN_GSAP_EASE.settle, duration: 0.18 }, 0.84);
          }
          if (accentTr) {
            tl.to(accentTr, { opacity: 0, ease: PSN_GSAP_EASE.settle, duration: 0.18 }, 0.84);
          }

          tl.to(
            galleryScale,
            {
              scale: 1.12,
              autoAlpha: 0,
              ease: PSN_GSAP_EASE.inOut,
              duration: 0.34,
            },
            0.84,
          );

          if (titleVeil) {
            tl.to(
              titleVeil,
              {
                opacity: 1,
                ease: PSN_GSAP_EASE.inOut,
                duration: 0.3,
              },
              0.86,
            );
          }

          if (titleAura) {
            tl.to(
              titleAura,
              {
                opacity: 1,
                scale: 1,
                ease: PSN_GSAP_EASE.settle,
                duration: 0.42,
              },
              0.94,
            );
          }

          // --- BEAT 3 (0.94 -> 1.38): Pure GPU-composited headline reveal & scale ---
          if (titleWrap) {
            tl.to(
              titleWrap,
              {
                opacity: 1,
                y: 0,
                ease: PSN_GSAP_EASE.settle,
                duration: 0.26,
              },
              0.94,
            ).to(
              titleWrap,
              {
                scale: 1,
                ease: PSN_GSAP_EASE.out,
                duration: 0.44,
              },
              0.94,
            );
          }

          if (performWord) {
            tl.to(
              performWord,
              {
                opacity: 1,
                y: 0,
                ease: PSN_GSAP_EASE.settle,
                duration: 0.3,
              },
              1.02,
            );
          }

          // --- BEAT 4 (1.38 -> 1.98): Headline glides smoothly to editorial crown ---
          if (titleWrap) {
            tl.to(
              titleWrap,
              {
                y: () => -(stage.clientHeight * 0.325),
                scale: 0.74,
                ease: PSN_GSAP_EASE.inOut,
                duration: 0.6,
              },
              1.38,
            );
          }

          if (titleAura) {
            tl.to(
              titleAura,
              {
                opacity: 0,
                ease: PSN_GSAP_EASE.settle,
                duration: 0.42,
              },
              1.48,
            );
          }

          // Keep total timeline duration locked to 2.10 (matching end: "+=210%")
          tl.to({}, { duration: 0.12 }, 1.98);
        },
      );

      // Mobile & Tablet (< 1024px) + motion enabled:
      // Pure GPU-composited scrubbed title reveal (zero blur rasterization).
      mm.add(
        "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
        () => {
          const el = mobileTitleRef.current;
          if (!el) return;

          gsap.fromTo(
            el,
            {
              scale: 0.84,
              opacity: 0.15,
              y: 18,
              transformOrigin: "50% 50%",
              force3D: true,
            },
            {
              scale: 1,
              opacity: 1,
              y: 0,
              ease: PSN_GSAP_EASE.settle,
              scrollTrigger: {
                trigger: el,
                start: "top 88%",
                end: "center 50%",
                scrub: 0.35,
                invalidateOnRefresh: true,
              },
            },
          );
        },
      );

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section
      id="services"
      ref={sectionRef}
      aria-label="PSN Studio Services and Spatial Showcase"
      className="relative z-10 w-full"
    >
      {/* ================================================================== */}
      {/* DESKTOP (lg+): Continuous dark-to-ash + fullscreen + title finale  */}
      {/* ================================================================== */}
      <div
        ref={desktopStageRef}
        className="relative hidden h-screen w-full items-center justify-center overflow-hidden supports-[height:100svh]:h-[100svh] lg:flex"
      >
        {/* Smooth dark forest-green → permanent soft ash (#F4F5F0) backdrop transition */}
        <div
          data-ash-transition
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 opacity-0"
          style={{
            background:
              "linear-gradient(180deg, #EAEDE5 0%, #F4F5F0 45%, #F4F5F0 100%)",
          }}
        />

        {/* Stationary Wide Side Matte-Glass Cards (z-10 — never slide, scale, or fade) */}
        <div className="pointer-events-none absolute inset-0 z-10 flex w-full items-center justify-between px-6 xl:px-8">
          <div className="pointer-events-auto w-[30.5%]">
            <MatteGlassTextCard
              num="01"
              title="VIDEO PRODUCTION"
              description="Brand films, product videos, commercials and creative storytelling that bring brands to life."
              dataAttr="left"
              className="h-[62svh] min-h-[450px] max-h-[580px] w-full"
            />
          </div>
          <div className="pointer-events-auto w-[30.5%]">
            <MatteGlassTextCard
              num="03"
              title="DIGITAL MARKETING"
              description="Strategic campaigns, audience targeting and performance-driven marketing that help businesses grow."
              dataAttr="right"
              className="h-[62svh] min-h-[450px] max-h-[580px] w-full"
            />
          </div>
        </div>

        {/* GPU-scaled depth shadow strictly behind the expanding center card (z-[15]) */}
        <div
          data-center-shadow
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15] m-auto h-[76svh] w-[33.5%] rounded-[32px] bg-[#030903]/45 shadow-[0_36px_96px_-18px_rgb(0_0_0/0.86),0_0_72px_-24px_rgb(183_255_0/0.24)] will-change-transform"
        />

        {/* True Edge-to-Edge Fullscreen Spatial Gallery Shell (z-20, 100% × 100svh) */}
        <div
          data-center-card
          className="pointer-events-none relative z-20 h-screen w-full supports-[height:100svh]:h-[100svh]"
        >
          <div
            data-center-clip
            className="relative h-full w-full overflow-hidden will-change-[clip-path]"
            style={{ clipPath: REST_CLIP }}
          >
            <SpatialGalleryInterior
              desktopScaled
              mounted={isDesktop === true}
              paused={galleryPaused}
            />

            {/* Subtle 02 studio marker tracking the visible top-left frame corner on GPU */}
            <span
              data-badge-tl
              style={{ left: "calc(33.25% + 22px)", top: "calc(12% + 20px)" }}
              className="pointer-events-none absolute z-20 inline-flex items-center gap-2 rounded-full border border-[#24500B]/14 bg-[#F4F5F0]/86 px-3 py-1 font-display text-[0.72rem] font-semibold tracking-[0.18em] text-[#030903]/80 backdrop-blur-md will-change-[transform,opacity]"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[#B7FF00] shadow-[0_0_8px_#B7FF00]"
              />
              02
            </span>

            {/* Subtle lime hairline accent tracking the visible top-right frame corner on GPU */}
            <span
              data-accent-tr
              aria-hidden="true"
              style={{ right: "calc(33.25% + 22px)", top: "calc(12% + 30px)" }}
              className="pointer-events-none absolute z-20 h-[2px] w-10 rounded-full bg-gradient-to-r from-[#B7FF00] to-[#24500B]/40 will-change-[transform,opacity]"
            />

            {/* Clean #F4F5F0 surface veil that completely clears gallery media before title */}
            <div
              data-title-veil
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[24] bg-[#F4F5F0] opacity-0 motion-reduce:hidden"
            />

            {/* Whisper-subtle botanical lime atmospheric light bloom behind centered title */}
            <div
              data-title-aura
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[25] opacity-0 motion-reduce:hidden"
              style={{
                background:
                  "radial-gradient(48% 38% at 50% 50%, rgb(213 255 105 / 0.14) 0%, rgb(234 237 229 / 0.35) 48%, transparent 76%)",
              }}
            />

            {/* Cinematic scroll-driven title centered precisely in the viewport */}
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-8 text-center motion-reduce:hidden">
              <div
                data-cinematic-title
                className="origin-center opacity-0 will-change-[transform,opacity]"
              >
                <CinematicTitleCopy id="studio-engine-heading" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reduced-motion desktop fallback: clean static title seamlessly above Bento */}
      <div className="hidden bg-[#F4F5F0] px-8 pb-8 pt-20 text-center motion-reduce:lg:flex motion-reduce:lg:items-center motion-reduce:lg:justify-center">
        <CinematicTitleCopy />
      </div>

      {/* ================================================================== */}
      {/* TABLET & MOBILE (< 1024px): Clean vertical layout + title reveal   */}
      {/* ================================================================== */}
      <div className="relative lg:hidden">
        <div className="relative px-4 pb-16 pt-2 sm:px-6 sm:pb-20 sm:pt-3 md:px-8">
          <div className="mx-auto grid max-w-[920px] grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
            <MatteGlassTextCard
              num="01"
              title="VIDEO PRODUCTION"
              description="Brand films, product videos, commercials and creative storytelling that bring brands to life."
              dataAttr="left"
              className="order-1 min-h-[300px] md:order-2 md:min-h-[350px]"
            />

            <div className="order-2 relative h-[420px] overflow-hidden rounded-[28px] sm:h-[460px] sm:rounded-[32px] md:order-1 md:col-span-2 md:h-[500px]">
              <SpatialGalleryInterior mounted={isDesktop === false} />
              <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 pt-5 sm:px-7 sm:pt-6">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#24500B]/14 bg-[#F4F5F0]/86 px-3 py-1 font-display text-[0.72rem] font-semibold tracking-[0.18em] text-[#030903]/80 backdrop-blur-md">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-[#B7FF00] shadow-[0_0_8px_#B7FF00]"
                  />
                  02
                </span>
                <span
                  aria-hidden="true"
                  className="h-[2px] w-10 rounded-full bg-gradient-to-r from-[#B7FF00] to-[#24500B]/40"
                />
              </div>
            </div>

            <MatteGlassTextCard
              num="03"
              title="DIGITAL MARKETING"
              description="Strategic campaigns, audience targeting and performance-driven marketing that help businesses grow."
              dataAttr="right"
              className="order-3 min-h-[300px] md:min-h-[350px]"
            />
          </div>

          {/* Smooth transition from dark PrismFlow into permanent #F4F5F0 soft ash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-b from-transparent to-[#F4F5F0]"
          />
        </div>

        {/* Mobile/Tablet cinematic title handoff right before the Bento cards */}
        <div className="flex items-center justify-center bg-[#F4F5F0] px-6 pb-8 pt-12 text-center sm:pb-10 sm:pt-16">
          <div ref={mobileTitleRef} className="origin-center will-change-transform">
            <CinematicTitleCopy />
          </div>
        </div>
      </div>
    </section>
  );
}

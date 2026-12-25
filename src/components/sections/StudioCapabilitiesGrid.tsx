"use client";

import * as React from "react";
import { BarChart3, Eye, Play, TrendingUp } from "lucide-react";
import {
  animate,
  MotionConfig,
  motion,
  useInView,
  useMotionValue,
  useTransform,
} from "motion/react";
import { AuraCard, type AuraScene } from "@/components/aura-card";
import { PixelFeatureCard } from "@/components/pixel-feature-card";
import {
  RecapCard,
  type RecapBadge,
  type RecapPart,
} from "@/components/recap-card";
import {
  TestimonialStack,
  type TestimonialStackItem,
} from "@/components/testimonial-stack";
import { CmsMediaView } from "@/components/cms/CmsMediaView";
import type { ResolvedSlotMedia } from "@/lib/cms-media";
import {
  PSN_DURATION,
  PSN_EASE,
  scheduleIdleTask,
  useHydratedReducedMotion,
} from "@/lib/motion";

/* -------------------------------------------------------------------------- */
/*  Curated PSN Studio data for the 4 retained Motion Brew components         */
/* -------------------------------------------------------------------------- */

const RECAP_PARTS: RecapPart[] = [
  "This quarter we produced ",
  { value: 42, suffix: " hero cuts", icon: "spark" },
  ", lifting paid conversions by ",
  { value: 38, prefix: "+", suffix: "%", icon: "trend" },
  " across ",
  { value: 2.4, decimals: 1, suffix: "M reach" },
  " at a ",
  { value: 4.8, decimals: 1, suffix: "x ROAS", icon: "streak" },
  " average.",
];

const RECAP_BADGES: RecapBadge[] = [
  {
    label: "Fast Cut",
    icon: "spark",
    note: "48-hour turnaround on paid social ad variants",
  },
  {
    label: "Retention",
    icon: "streak",
    note: "4.8x average thumb-stop engagement across launches",
  },
  {
    label: "Scale",
    icon: "trend",
    note: "2.4M verified campaign impressions delivered",
  },
  {
    label: "Q1 Slate",
    icon: "time",
    note: "78% through upcoming commercial production slate",
    progress: 0.78,
  },
];

function PartnerWordmark({
  code,
  name,
  darkBadge = false,
}: {
  code: string;
  name: string;
  darkBadge?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={
          darkBadge
            ? "grid size-6 place-items-center rounded-md bg-[#142D0B] font-display text-[11px] font-bold tracking-[-0.02em] text-[#B7FF00]"
            : "grid size-6 place-items-center rounded-md bg-[#EAEDE5] font-display text-[11px] font-bold tracking-[-0.02em] text-[#142D0B] ring-1 ring-[#142D0B]/12"
        }
      >
        {code}
      </span>
      <span className="font-display text-[0.95rem] font-semibold tracking-[-0.02em] text-[#030903]">
        {name}
      </span>
    </span>
  );
}

const CLIENT_TESTIMONIALS: TestimonialStackItem[] = [
  {
    quote:
      "PSN turned our flagship launch into a campaign audiences actually replayed. Paid conversions climbed 38% inside the first month.",
    name: "Elena Vance",
    role: "VP of Brand, Solis Audio",
    logo: <PartnerWordmark code="SA" name="Solis Audio" darkBadge />,
  },
  {
    quote:
      "Rare to work with a studio that directs with cinema restraint while obsessing over three-second hooks and media performance.",
    name: "Marcus Lindholm",
    role: "Head of Growth, Nordik Mobility",
    logo: <PartnerWordmark code="NM" name="Nordik" />,
  },
  {
    quote:
      "From storyboard to final 4K grade, every frame carried our voice. Unaided brand recall more than doubled across YouTube.",
    name: "Nadia Al-Mansoor",
    role: "Creative Lead, Kova Wellness",
    logo: <PartnerWordmark code="KW" name="Kova" darkBadge />,
  },
  {
    quote:
      "They rebuilt our creative testing engine from scratch. We ship fresh ad iterations weekly without ever sacrificing polish.",
    name: "Julian Brooks",
    role: "CMO, Vespera Optics",
    logo: <PartnerWordmark code="VO" name="Vespera" />,
  },
];

const AURA_SCENES: AuraScene[] = [
  {
    query: "campaign",
    results: [
      { label: "Launch hero campaign cut", icon: "deploy", hint: "G L" },
      { label: "Review shoot storyboards", icon: "file" },
      { label: "Export 4K master deliverables", icon: "download" },
    ],
    pick: 0,
  },
  {
    query: "growth",
    results: [
      { label: "Sync Meta & YouTube creative", icon: "deploy", hint: "S A" },
      { label: "Inspect live ROAS attribution", icon: "history" },
      { label: "Send weekly client report", icon: "mail" },
    ],
    pick: 1,
  },
  {
    query: "crew",
    results: [
      { label: "Book studio production day", icon: "invite", hint: "B S" },
      { label: "Assign colorist & edit bay", icon: "team" },
      { label: "Dispatch location call sheet", icon: "mail" },
    ],
    pick: 0,
  },
];

/**
 * Custom PSN Studio Live Campaign Monitor displayed inside PixelFeatureCard's
 * 3D tilting device (zero placeholder imagery, live animated score & bars).
 */
function CampaignMonitorScreen() {
  const ref = React.useRef<HTMLDivElement>(null);
  const still = useHydratedReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.15 });
  const shown = still || inView;

  const score = useMotionValue(0);
  const scoreText = useTransform(score, (v) => Math.round(v).toString());

  React.useEffect(() => {
    if (!shown) return;
    if (still) {
      score.set(94);
      return;
    }
    const ctrl = animate(score, 94, {
      duration: 1.1,
      delay: 0.25,
      ease: PSN_EASE,
    });
    return () => ctrl.stop();
  }, [shown, still, score]);

  const bars = [0.46, 0.58, 0.52, 0.74, 0.68, 0.84, 0.96];
  const rows = [
    { icon: Eye, label: "3s Hook Rate", value: "68%" },
    { icon: Play, label: "Avg Watch", value: "42s" },
    { icon: TrendingUp, label: "Paid ROAS", value: "4.8x" },
  ];

  return (
    <div
      ref={ref}
      className="flex h-full flex-col bg-[#FAFBF8] px-4 pt-12 text-[#030903]"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-full bg-[#142D0B] font-display text-[11px] font-bold tracking-[-0.02em] text-[#B7FF00]">
            PS
          </span>
          <div className="leading-tight">
            <p className="text-[11px] text-[#030903]/55">Active campaign</p>
            <p className="font-display text-[13px] font-semibold tracking-[-0.02em]">
              PSN Pulse
            </p>
          </div>
        </div>
        <span className="grid size-8 place-items-center rounded-full bg-[#EAEDE5] text-[#142D0B]">
          <BarChart3 className="size-4" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-3.5 rounded-2xl border border-[#142D0B]/[0.07] bg-[#EAEDE5]/75 p-3.5">
        <div className="flex items-start justify-between">
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#142D0B]/70">
            Creative score
          </p>
          <span className="rounded-full bg-[#142D0B] px-2 py-0.5 text-[10px] font-semibold text-[#B7FF00]">
            +14%
          </span>
        </div>
        <p className="mt-1 font-display text-[30px] font-semibold leading-none tracking-[-0.03em]">
          <motion.span className="tabular-nums">{scoreText}</motion.span>
          <span className="text-sm font-normal text-[#030903]/45">/100</span>
        </p>
        <div className="mt-3 flex h-11 items-end gap-1.5">
          {bars.map((v, i) => (
            <motion.span
              key={i}
              className="flex-1 origin-bottom rounded-[4px]"
              style={{
                height: `${v * 100}%`,
                backgroundColor:
                  i === bars.length - 1
                    ? "#B7FF00"
                    : i === bars.length - 2
                      ? "#142D0B"
                      : "rgba(20, 45, 11, 0.18)",
              }}
              initial={still ? false : { scaleY: 0 }}
              animate={shown ? { scaleY: 1 } : undefined}
              transition={{
                type: "spring",
                stiffness: 190,
                damping: 20,
                delay: still ? 0 : 0.35 + i * 0.04,
              }}
            />
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {rows.map((r, i) => (
          <motion.div
            key={r.label}
            className="flex items-center gap-2.5 rounded-2xl border border-[#142D0B]/[0.06] bg-white/90 px-3 py-2"
            initial={{ opacity: 0, x: 14 }}
            animate={shown ? { opacity: 1, x: 0 } : undefined}
            transition={{
              duration: still ? 0 : 0.42,
              delay: still ? 0 : 0.45 + i * 0.06,
              ease: PSN_EASE,
            }}
          >
            <span className="grid size-7 place-items-center rounded-full bg-[#EAEDE5] text-[#142D0B]">
              <r.icon className="size-3.5" aria-hidden="true" />
            </span>
            <span className="flex-1 text-[12.5px] text-[#030903]/72">
              {r.label}
            </span>
            <span className="font-display text-[13px] font-semibold tabular-nums text-[#030903]">
              {r.value}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** Staggered scroll-reveal Bento cell with instant reduced-motion parity. */
function BentoCell({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const still = useHydratedReducedMotion();

  if (still) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: PSN_DURATION.card, delay, ease: PSN_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Dynamically split 4-card Motion Brew grid (loaded just before entering view
 * so ~190 KB of card code, AuraCard WebGL, and PixelFeatureCard Canvas 2D stay
 * off the initial Hero hydration critical path).
 */
export function StudioCapabilitiesGrid({
  telemetryMedia = null,
}: {
  telemetryMedia?: ResolvedSlotMedia | null;
} = {}) {
  const still = useHydratedReducedMotion();
  // Progressive 4-slice mount: splits RecapCard (0), TestimonialStack (1),
  // PixelFeatureCard (2), and AuraCard (3) across separate idle frames inside
  // exact-height `[contain:layout_style]` Bento cells (CLS = 0.000) so no
  // card mount invalidates document layout or triggers a ScrollTrigger reflow.
  const [mountStage, setMountStage] = React.useState(still ? 3 : 0);

  React.useEffect(() => {
    if (mountStage >= 3) return;
    return scheduleIdleTask(
      () => {
        React.startTransition(() => {
          setMountStage((prev) => Math.min(3, prev + 1));
        });
      },
      mountStage === 0 ? 45 : 95,
    );
  }, [mountStage]);

  const stackReady = mountStage >= 1;
  const pixelReady = mountStage >= 2;
  const auraReady = mountStage >= 3;

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 xl:gap-6">
        {/* 1. RECAP CARD — Compact Editorial Paper-Ash Matte */}
        <BentoCell
          delay={0}
          className="md:col-span-12 lg:col-span-5 xl:col-span-4 [contain:layout_style]"
        >
          <RecapCard
            title="Campaign pulse"
            period="Q4 Studio"
            parts={RECAP_PARTS}
            badges={RECAP_BADGES}
            actionLabel="Review studio metrics"
            href="#contact"
            className="h-full min-h-[430px] shadow-[0_12px_34px_-28px_rgba(3,9,3,0.13)] lg:min-h-[464px]"
          />
        </BentoCell>

        {/* 2. TESTIMONIAL STACK — Wide Sage-Ash Interactive Deck Stage */}
        {stackReady ? (
          <BentoCell
            delay={0.08}
            className="md:col-span-12 lg:col-span-7 xl:col-span-8 [contain:layout_style]"
          >
            <div className="relative flex h-full min-h-[430px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#142D0B]/[0.08] bg-[#EAEDE5]/72 p-6 shadow-[0_14px_38px_-30px_rgba(3,9,3,0.14)] sm:rounded-[32px] sm:p-7 lg:min-h-[464px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full"
                style={{
                  background:
                    "radial-gradient(circle, rgb(183 255 0 / 0.14) 0%, transparent 70%)",
                }}
              />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="size-1.5 rounded-full bg-[#142D0B]"
                  />
                  <span className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-[#142D0B]/75">
                    Client Perspectives
                  </span>
                </div>
                <span className="rounded-full border border-[#142D0B]/10 bg-[#FAFBF8]/80 px-3 py-1 font-sans text-[0.72rem] font-medium text-[#030903]/60">
                  Drag or click deck
                </span>
              </div>

              <div className="relative z-10 mt-2 flex flex-1 items-center justify-center">
                <TestimonialStack
                  testimonials={CLIENT_TESTIMONIALS}
                  width={470}
                  height={280}
                  stars={false}
                  autoplay={7000}
                />
              </div>
            </div>
          </BentoCell>
        ) : (
          <div
            aria-hidden="true"
            className="min-h-[430px] rounded-[28px] border border-[#142D0B]/[0.06] bg-[#EAEDE5]/72 sm:rounded-[32px] md:col-span-12 lg:col-span-7 lg:min-h-[464px] xl:col-span-8"
          />
        )}

        {/* 3. PIXEL FEATURE CARD — Wide Left Telemetry & 3D Device Showcase */}
        {pixelReady ? (
          <BentoCell
            delay={0.04}
            className="md:col-span-12 lg:col-span-7 [contain:layout_style]"
          >
            <PixelFeatureCard
              color="#142D0B"
              accentColor="#B7FF00"
              cellSize={6}
              shape="square"
              speed={0.72}
              coverage={1.32}
              density={0.68}
              floor={true}
              className="h-[640px] shadow-[0_14px_38px_-30px_rgba(3,9,3,0.16)] md:h-[500px]"
              phoneClassName="top-[285px] md:left-auto md:right-6 md:top-9 md:ml-0 xl:right-10"
              aside={
                <div className="pointer-events-none flex h-full flex-col justify-between p-6 sm:p-7 md:h-[500px] md:max-w-[295px] lg:max-w-[252px] lg:p-6 xl:max-w-[340px] xl:p-8">
                  <div className="rounded-2xl border border-[#030903]/[0.06] bg-[#F4F5F0]/88 p-5 backdrop-blur-sm">
                    <div className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-[#B7FF00] ring-2 ring-[#142D0B]/20"
                      />
                      <span className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[#142D0B]/80">
                        Live Creative Telemetry
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-[1.4rem] font-semibold leading-[1.15] tracking-[-0.03em] text-[#030903] xl:text-[1.6rem]">
                      Every Frame,{" "}
                      <span className="font-serif font-medium italic text-[#142D0B]">
                        Measured.
                      </span>
                    </h3>
                    <p className="mt-2.5 font-sans text-[0.88rem] leading-[1.6] text-[#030903]/70">
                      Track hook retention, watch depth, and paid attribution
                      across every cut in real time.
                    </p>
                  </div>

                  <div className="mt-4 hidden gap-2.5 md:flex">
                    <div className="flex-1 rounded-2xl border border-[#030903]/[0.06] bg-[#FAFBF8]/92 px-3.5 py-3 backdrop-blur-sm">
                      <p className="font-display text-[1.2rem] font-semibold tabular-nums leading-none text-[#030903]">
                        68%
                      </p>
                      <p className="mt-1.5 text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[#142D0B]/70">
                        3s Hook Rate
                      </p>
                    </div>
                    <div className="flex-1 rounded-2xl border border-[#030903]/[0.06] bg-[#142D0B]/94 px-3.5 py-3 backdrop-blur-sm">
                      <p className="font-display text-[1.2rem] font-semibold tabular-nums leading-none text-[#B7FF00]">
                        4.8x
                      </p>
                      <p className="mt-1.5 text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[#F4F5F0]/72">
                        Avg Paid Lift
                      </p>
                    </div>
                  </div>
                </div>
              }
            >
              {telemetryMedia ? (
                <div className="relative h-full w-full overflow-hidden bg-[#071607]">
                  <CmsMediaView
                    media={telemetryMedia}
                    alt="PSN Studio Capability Visual"
                    data-cms-slot="what_we_create.capability_card_visuals"
                    className="size-full object-cover"
                  />
                </div>
              ) : (
                <CampaignMonitorScreen />
              )}
            </PixelFeatureCard>
          </BentoCell>
        ) : (
          <div
            aria-hidden="true"
            className="h-[640px] rounded-[28px] border border-[#030903]/[0.06] bg-[#EAEDE5]/85 sm:rounded-[32px] md:col-span-12 md:h-[500px] lg:col-span-7"
          />
        )}

        {/* 4. AURA CARD — Right Luminous Botanical Visual Feature Card */}
        {auraReady ? (
          <BentoCell
            delay={0.1}
            className="md:col-span-12 lg:col-span-5 [contain:layout_style]"
          >
            <AuraCard
              title="Studio ops, one keystroke away"
              description="Trigger campaign cuts, sync paid media channels, and dispatch shoot crews from a single command workflow."
              scenes={AURA_SCENES}
              keys={["⌘", "K"]}
              colors={["#142D0B", "#24500B", "#7CB814", "#D5FF69"]}
              accent="#B7FF00"
              grain={0.9}
              noise={0.48}
              speed={0.42}
              ripple={0.36}
              className="h-[500px] shadow-[0_14px_38px_-30px_rgba(3,9,3,0.16)]"
            />
          </BentoCell>
        ) : (
          <div
            aria-hidden="true"
            className="h-[500px] rounded-[28px] border border-[#030903]/[0.06] bg-[#FAFBF8] sm:rounded-[32px] md:col-span-12 lg:col-span-5"
          />
        )}
      </div>
    </MotionConfig>
  );
}

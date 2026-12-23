const STUDIO_METRICS = [
  { label: "ENGAGEMENT", value: "4.8x" },
  { label: "CONVERSIONS", value: "+38%" },
  { label: "REACH", value: "2.4M" },
  { label: "GROWTH", value: "3.2x" },
] as const;

/**
 * Minimal inline editorial statistics positioned cleanly in the Hero-to-Gallery
 * transition area at 70% opacity — pure typography with zero backgrounds,
 * borders, glass pills, shadows, or decorative containers.
 *
 * Pure Server Component animated via GPU-composited CSS keyframes (zero JS).
 */
export function TransitionMetrics() {
  return (
    <div
      data-transition-metrics
      aria-label="Key performance highlights"
      className="relative z-20 mt-0 w-full px-5 pb-6 pt-2 sm:-mt-10 sm:px-8 sm:pb-6 sm:pt-0 lg:-mt-11 lg:pb-2"
    >
      <ul className="mx-auto flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5 opacity-70 sm:gap-x-10 lg:gap-x-12">
        {STUDIO_METRICS.map((metric) => (
          <li
            key={metric.label}
            className="inline-flex items-baseline gap-2 font-sans"
          >
            <span className="text-[0.72rem] font-medium uppercase tracking-[0.15em] text-[#F7F9F4] sm:text-[0.75rem]">
              {metric.label}
            </span>
            <span className="text-[0.9rem] font-semibold tabular-nums tracking-[-0.02em] text-[#B7FF00] sm:text-[0.95rem]">
              {metric.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

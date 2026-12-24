"use client";

/**
 * Adapted from Motion Brew's `BlurAccordion` (`blur-accordion`).
 * Preserves the spring-driven MotionValue height, velocity-coupled vertical
 * motion blur, ResizeObserver height tracking, WAI-ARIA region attributes,
 * Arrow/Home/End keyboard navigation, and reduced-motion instant transitions.
 *
 * Styled as individual calm rows on the `#F4F5F0` canvas:
 * - Expanded row: crisp `#FFFFFF` rounded rectangular card with generous
 *   padding and a circular forest-green control showing a subtle lime minus.
 * - Collapsed rows: soft `#ECEFE8` rounded pill-like bars with left-aligned
 *   questions and a circular white button with a crisp plus icon on the right.
 */

import * as React from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useVelocity,
} from "motion/react";
import { cn } from "@/lib/cn";
import { PSN_EASE, useHydratedReducedMotion } from "@/lib/motion";

export interface BlurAccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
}

export interface BlurAccordionProps {
  /** Rows, top to bottom. */
  items: readonly BlurAccordionItem[];
  /** Allow multiple panels open simultaneously. Defaults to `false` (one open at a time). */
  multiple?: boolean;
  /** Item IDs expanded on initial render. Defaults to the first item. */
  defaultOpen?: string[];
  /** Maximum vertical motion blur in px mid-travel (`0` disables blur). Defaults to `3`. */
  blur?: number;
  /** Critically damped spring stiffness for height transitions. Defaults to `340`. */
  stiffness?: number;
  /** Callback invoked whenever the set of open item IDs changes. */
  onOpenChange?: (open: string[]) => void;
  className?: string;
}

const MASS = 1;
const criticalDamping = (k: number) => 2 * Math.sqrt(k * MASS);

interface AccordionRowProps {
  item: BlurAccordionItem;
  open: boolean;
  hasInteracted: boolean;
  onToggle: () => void;
  blur: number;
  stiffness: number;
  still: boolean;
  uid: string;
  headerRef: (el: HTMLButtonElement | null) => void;
}

const AccordionRow = React.memo(function AccordionRow({
  item,
  open,
  hasInteracted,
  onToggle,
  blur,
  stiffness,
  still,
  uid,
  headerRef,
}: AccordionRowProps) {
  const filterId = `${uid}-blur-${item.id}`;
  const headerId = `${uid}-h-${item.id}`;
  const panelId = `${uid}-p-${item.id}`;

  const innerRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const blurNodeRef = React.useRef<SVGFEGaussianBlurElement>(null);
  const placedRef = React.useRef(false);

  const height = useMotionValue(0);
  const speed = useVelocity(height);

  // Subtle vertical motion blur driven by panel travel speed, attached only while moving.
  useMotionValueEvent(speed, "change", (v) => {
    const sd = blur > 0 && !still ? Math.min(blur, Math.abs(v) / 160) : 0;
    blurNodeRef.current?.setAttribute("stdDeviation", `0 ${sd.toFixed(2)}`);
    if (panelRef.current) {
      panelRef.current.style.filter = sd > 0.06 ? `url(#${filterId})` : "none";
    }
  });

  React.useLayoutEffect(() => {
    const target = open ? (innerRef.current?.offsetHeight ?? 0) : 0;
    if (!placedRef.current || still) {
      height.set(target);
      placedRef.current = true;
      return;
    }
    const controls = animate(height, target, {
      type: "spring",
      stiffness,
      // Critically damped (1.04x) for smooth, composed settle with zero bounce.
      damping: criticalDamping(stiffness) * 1.04,
      mass: MASS,
    });
    return () => controls.stop();
  }, [open, still, stiffness, height]);

  // Keep open panel height synced cleanly if viewport width or font metrics change.
  React.useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (open && Math.abs(speed.get()) < 1) {
        height.set(el.offsetHeight);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, height, speed]);

  return (
    <div
      data-faq-item={item.id}
      data-open={open ? "true" : "false"}
      className={cn(
        "relative overflow-hidden border transition-[background-color,border-color,box-shadow,border-radius] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        open
          ? "rounded-[22px] border-[#E3E7DD] bg-[#FFFFFF] shadow-[0_14px_34px_-26px_rgba(7,22,7,0.14),0_2px_6px_-2px_rgba(7,22,7,0.04)] sm:rounded-[24px]"
          : "rounded-[24px] border-[#E3E7DD]/70 bg-[#ECEFE8] shadow-none hover:bg-[#E7EBE2] sm:rounded-[28px]",
      )}
    >
      {blur > 0 && !still && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute size-0 overflow-hidden"
        >
          <filter id={filterId} x="-4%" y="-18%" width="108%" height="136%">
            <feGaussianBlur ref={blurNodeRef} stdDeviation="0 0" />
          </filter>
        </svg>
      )}

      <h3 className="m-0">
        <button
          ref={headerRef}
          type="button"
          id={headerId}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className={cn(
            "group flex w-full cursor-pointer items-center justify-between gap-4 text-left outline-none transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:gap-6",
            "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#071607]/35",
            open
              ? "px-5 pb-3 pt-5 sm:px-7 sm:pb-3.5 sm:pt-7"
              : "px-5 py-4 sm:px-7 sm:py-[18px]",
          )}
        >
          <span
            className={cn(
              "font-display text-[0.98rem] font-medium leading-[1.38] tracking-[-0.018em] transition-colors duration-200 sm:text-[1.08rem]",
              open
                ? "text-[#071607]"
                : "text-[#142018] group-hover:text-[#071607]",
            )}
          >
            {item.title}
          </span>

          {/* Circular expand / collapse control (white circle + plus when collapsed; forest circle + lime minus when expanded) */}
          <span
            aria-hidden="true"
            className={cn(
              "relative grid size-9 shrink-0 place-items-center rounded-full border transition-colors duration-200 sm:size-10",
              open
                ? "border-[#071607] bg-[#071607] text-[#B7FF00]"
                : "border-[#E3E7DD] bg-[#FFFFFF] text-[#071607] shadow-[0_1px_2px_rgba(7,22,7,0.05)] group-hover:border-[#071607]/20",
            )}
          >
            <span className="absolute h-[1.5px] w-3 rounded-full bg-current" />
            <motion.span
              initial={false}
              animate={{
                scaleY: open ? 0 : 1,
                opacity: open ? 0 : 1,
              }}
              transition={{
                duration: still ? 0 : 0.22,
                ease: PSN_EASE,
              }}
              className="absolute h-3 w-[1.5px] rounded-full bg-current"
            />
          </span>
        </button>
      </h3>

      <motion.div
        ref={panelRef}
        id={panelId}
        role="region"
        aria-labelledby={headerId}
        aria-hidden={!open}
        style={hasInteracted ? { height } : open ? undefined : { height: 0 }}
        className="overflow-hidden"
      >
        <motion.div
          ref={innerRef}
          initial={false}
          animate={{
            opacity: open ? 1 : 0,
            y: open ? 0 : -4,
          }}
          transition={{
            duration: still ? 0 : 0.28,
            ease: PSN_EASE,
            delay: open && !still ? 0.04 : 0,
          }}
          className="px-5 pb-6 pt-0 sm:px-7 sm:pb-7"
        >
          <p className="max-w-[58ch] font-sans text-[0.9rem] leading-[1.68] text-[#5C675F] sm:text-[0.95rem]">
            {item.content}
          </p>
        </motion.div>
      </motion.div>
    </div>
  );
});

export const BlurAccordion = React.forwardRef<
  HTMLDivElement,
  BlurAccordionProps
>(function BlurAccordion(
  {
    items,
    multiple = false,
    defaultOpen,
    blur = 3,
    stiffness = 340,
    onOpenChange,
    className,
  },
  ref,
) {
  const still = useHydratedReducedMotion();
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const [openIds, setOpenIds] = React.useState<string[]>(
    () => defaultOpen ?? (items[0] ? [items[0].id] : []),
  );
  const [hasInteracted, setHasInteracted] = React.useState(false);
  const headersRef = React.useRef<(HTMLButtonElement | null)[]>([]);

  const toggle = React.useCallback(
    (id: string) => {
      setHasInteracted(true);
      setOpenIds((prev) => {
        const isOpen = prev.includes(id);
        const next = isOpen
          ? prev.filter((x) => x !== id)
          : multiple
            ? [...prev, id]
            : [id];
        onOpenChange?.(next);
        return next;
      });
    },
    [multiple, onOpenChange],
  );

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const current = headersRef.current.indexOf(
        document.activeElement as HTMLButtonElement,
      );
      if (current < 0 || items.length === 0) return;

      const focusAt = (index: number) => {
        const wrapped = (index + items.length) % items.length;
        headersRef.current[wrapped]?.focus();
      };

      if (e.key === "ArrowDown") {
        e.preventDefault();
        focusAt(current + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        focusAt(current - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        focusAt(0);
      } else if (e.key === "End") {
        e.preventDefault();
        focusAt(items.length - 1);
      }
    },
    [items.length],
  );

  return (
    <div
      ref={ref}
      onKeyDown={handleKeyDown}
      data-faq-accordion
      className={cn("flex w-full flex-col gap-3 sm:gap-3.5", className)}
    >
      {items.map((item, i) => (
        <AccordionRow
          key={item.id}
          item={item}
          open={openIds.includes(item.id)}
          hasInteracted={hasInteracted}
          onToggle={() => toggle(item.id)}
          blur={blur}
          stiffness={stiffness}
          still={still}
          uid={uid}
          headerRef={(el) => {
            headersRef.current[i] = el;
          }}
        />
      ))}
    </div>
  );
});

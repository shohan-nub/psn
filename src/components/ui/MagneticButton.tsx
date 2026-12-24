"use client";

/**
 * Adapted from Motion Brew's `MagneticButton` (`magnetic-button`).
 * Provides a restrained cursor pull on desktop mice while degrading cleanly to
 * a stationary button on touch devices and `prefers-reduced-motion`.
 */

import * as React from "react";
import {
  type HTMLMotionProps,
  motion,
  type SpringOptions,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import { cn } from "@/lib/cn";
import { useHydratedReducedMotion } from "@/lib/motion";

const RESTRAINED_SPRING: SpringOptions = {
  stiffness: 340,
  damping: 26,
  mass: 0.7,
};

export interface MagneticButtonProps extends Omit<
  HTMLMotionProps<"button">,
  "children"
> {
  children?: React.ReactNode;
  /** Fraction of cursor offset followed by the button. Defaults to `0.18`. */
  strength?: number;
  /** Extra label parallax fraction. Defaults to `0.08`. */
  labelStrength?: number;
  /** Render as a native anchor when provided. */
  href?: string;
  target?: string;
  rel?: string;
}

export const MagneticButton = React.forwardRef<
  HTMLButtonElement,
  MagneticButtonProps
>(function MagneticButton(
  {
    children,
    className,
    strength = 0.18,
    labelStrength = 0.08,
    type = "button",
    href,
    target,
    rel,
    onPointerMove,
    onPointerLeave,
    ...props
  },
  ref,
) {
  const still = useHydratedReducedMotion();

  const dx = useMotionValue(0);
  const dy = useMotionValue(0);

  const x = useSpring(
    useTransform(dx, (v) => v * strength),
    RESTRAINED_SPRING,
  );
  const y = useSpring(
    useTransform(dy, (v) => v * strength),
    RESTRAINED_SPRING,
  );
  const labelX = useSpring(
    useTransform(dx, (v) => v * labelStrength),
    RESTRAINED_SPRING,
  );
  const labelY = useSpring(
    useTransform(dy, (v) => v * labelStrength),
    RESTRAINED_SPRING,
  );

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(event);
    if (still || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    dx.set(event.clientX - rect.left - rect.width / 2);
    dy.set(event.clientY - rect.top - rect.height / 2);
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(event);
    dx.set(0);
    dy.set(0);
  };

  const Tag = (href ? motion.a : motion.button) as typeof motion.button;
  const linkProps = href
    ? {
        href,
        target,
        rel: rel ?? (target === "_blank" ? "noopener noreferrer" : undefined),
      }
    : { type };

  return (
    <Tag
      ref={ref}
      {...linkProps}
      style={still ? undefined : { x, y }}
      whileTap={still ? undefined : { scale: 0.98 }}
      transition={RESTRAINED_SPRING}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative isolate inline-flex cursor-pointer select-none items-center justify-center gap-2.5 overflow-hidden rounded-full font-display font-medium outline-none transition-colors duration-200",
        className,
      )}
      {...props}
    >
      <motion.span
        className="relative inline-flex items-center gap-2.5"
        style={still ? undefined : { x: labelX, y: labelY }}
      >
        {children}
      </motion.span>
    </Tag>
  );
});

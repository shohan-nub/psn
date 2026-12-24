"use client";

import * as React from "react";
import { motion } from "motion/react";
import { FAQ_SECTION_COPY, type FaqItem } from "@/data/faq";
import {
  BlurAccordion,
  type BlurAccordionItem,
} from "@/components/ui/BlurAccordion";
import { PSN_DURATION, PSN_EASE, useHydratedReducedMotion } from "@/lib/motion";

export function FaqSectionContent({ items }: { items: readonly FaqItem[] }) {
  const still = useHydratedReducedMotion();

  const accordionItems = React.useMemo<BlurAccordionItem[]>(
    () =>
      items.map((item) => ({
        id: item.id,
        title: item.question,
        content: item.answer,
      })),
    [items],
  );

  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 12 }}
      whileInView={still ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{
        duration: still ? 0 : PSN_DURATION.base,
        ease: PSN_EASE,
      }}
    >
      <header className="text-center">
        <p className="inline-flex items-center justify-center gap-2 font-display text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#5C665E]">
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-[#B7FF00] ring-1 ring-[#071607]/18"
          />
          {FAQ_SECTION_COPY.eyebrow}
        </p>

        <h2
          id="faq-heading"
          className="mt-3.5 font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.036em] text-[#071607] sm:mt-4 sm:text-[2.55rem] lg:text-[2.95rem]"
        >
          {FAQ_SECTION_COPY.heading}
        </h2>
      </header>

      <div className="mt-10 sm:mt-12 lg:mt-14">
        <BlurAccordion
          items={accordionItems}
          multiple={false}
          defaultOpen={accordionItems[0] ? [accordionItems[0].id] : []}
          blur={3}
          stiffness={340}
        />
      </div>
    </motion.div>
  );
}

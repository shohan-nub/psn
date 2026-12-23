import { Fragment } from "react";
import { cn } from "@/lib/cn";

type BlurTextProps = {
  text: string;
  className?: string;
  wordClassName?: string;
};

/**
 * Word-split text for a blur-in reveal.
 *
 * Adapted from React Bits' `BlurText` (https://reactbits.dev/text-animations/blur-text).
 * The original drives its own animation per instance; here the component only
 * renders the split markup (`[data-word]`) so the hero's single GSAP timeline
 * can choreograph every line together with the card, logo and CTAs.
 *
 * Words remain real text separated by real spaces, so the heading reads
 * naturally for screen readers and copy/paste.
 */
export function BlurText({ text, className, wordClassName }: BlurTextProps) {
  const words = text.split(" ");

  return (
    <span className={className}>
      {words.map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          <span
            data-word
            className={cn("inline-block", wordClassName)}
          >
            {word}
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}

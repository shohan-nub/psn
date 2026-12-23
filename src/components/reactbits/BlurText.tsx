import { type CSSProperties, Fragment } from "react";
import { cn } from "@/lib/cn";

type BlurTextProps = {
  text: string;
  className?: string;
  wordClassName?: string;
  startIndex?: number;
};

/**
 * Word-split text for a staggered compositor-thread reveal.
 *
 * Adapted from React Bits' `BlurText` (https://reactbits.dev/text-animations/blur-text).
 * Renders split `[data-word]` spans with `--word-i` stagger indices so CSS
 * keyframes animate every word smoothly on the compositor thread without JS.
 *
 * Words remain real text separated by real spaces, so the heading reads
 * naturally for screen readers and copy/paste.
 */
export function BlurText({
  text,
  className,
  wordClassName,
  startIndex = 0,
}: BlurTextProps) {
  const words = text.split(" ");

  return (
    <span className={className}>
      {words.map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          <span
            data-word
            style={{ "--word-i": startIndex + i } as CSSProperties}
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

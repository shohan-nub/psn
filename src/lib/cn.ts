/** Tiny className joiner (keeps the dependency footprint at zero). */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

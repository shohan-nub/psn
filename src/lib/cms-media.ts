import type { MediaKind } from "@/db/schema";

export interface ResolvedSlotMedia {
  sectionKey: string;
  slotKey: string;
  kind: MediaKind;
  src: string;
  poster: string | null;
  fallbackSrc: string | null;
  width: number | null;
  height: number | null;
  filename: string | null;
  isDefault: boolean;
}

/**
 * Serializable map of active published CMS slot assignments keyed by
 * `"${sectionKey}.${slotKey}"`. Passed from Server Components to public
 * sections without exposing DB credentials, internal IDs, or disk paths.
 */
export type PublicCmsMediaMap = Record<string, ResolvedSlotMedia>;

export function getCmsSlot(
  map: PublicCmsMediaMap | undefined,
  sectionKey: string,
  slotKey: string,
): ResolvedSlotMedia | null {
  if (!map) return null;
  return map[`${sectionKey}.${slotKey}`] ?? null;
}

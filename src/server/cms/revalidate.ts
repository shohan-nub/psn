export const CMS_MEDIA_CACHE_TAG = "cms-media";
export const CMS_TESTIMONIALS_CACHE_TAG = "cms-testimonials";

/**
 * Immediately invalidates Next.js cached CMS media data and the public homepage
 * after any Admin Panel slot assignment, replacement, restore, or deletion.
 * Also invalidates testimonials cache so replaced profile photos update live.
 * Safe to invoke from background workers or CLI scripts outside a Next.js
 * request context (no-ops cleanly when Next.js cache hooks are unavailable).
 */
export async function revalidatePublicCms(): Promise<void> {
  try {
    const { revalidatePath, revalidateTag } = await import("next/cache");
    revalidateTag(CMS_MEDIA_CACHE_TAG, { expire: 0 });
    revalidateTag(CMS_TESTIMONIALS_CACHE_TAG, { expire: 0 });
    revalidatePath("/");
  } catch {
    // Expected when invoked from standalone CLI scripts (e.g. worker:media)
  }
}

/**
 * Immediately invalidates Next.js cached testimonials and the public homepage
 * after adding, editing, reordering, publishing, hiding, or deleting reviews.
 */
export async function revalidatePublicTestimonials(): Promise<void> {
  try {
    const { revalidatePath, revalidateTag } = await import("next/cache");
    revalidateTag(CMS_TESTIMONIALS_CACHE_TAG, { expire: 0 });
    revalidatePath("/");
  } catch {
    // Expected when invoked from standalone CLI scripts
  }
}

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db/client";
import { mediaSlots, type SlotAcceptedKind } from "@/db/schema";
import { portfolioItems } from "@/data/portfolio";

export interface SectionSlotDefinition {
  sectionKey: string;
  sectionLabel: string;
  sectionOrder: number;
  slotKey: string;
  slotLabel: string;
  slotOrder: number;
  acceptedKind: SlotAcceptedKind;
  description: string;
  /** Immutable original static path/URL fallback for safe rendering if unassigned. */
  defaultStaticPath: string | null;
  /** Stable origin key matching imported `media_assets.source_origin_key`. */
  defaultSourceOriginKey: string | null;
}

const unsplash = (id: string, w = 720, q = 70) =>
  `https://images.unsplash.com/${id}?w=${w}&q=${q}&auto=format&fit=crop`;

const CATEGORY_NAMES: Record<string, string> = {
  "brand-films": "Brand Films",
  commercials: "Product Commercials",
  "paid-social": "Paid Social",
  "creative-direction": "Creative Direction",
};

const SELECTED_WORK_SLOTS: SectionSlotDefinition[] = portfolioItems.map(
  (item, index) => {
    const num = String(index + 1).padStart(2, "0");
    const colNum = (item.column ?? index % 3) + 1;
    const catName = CATEGORY_NAMES[item.category] ?? item.category;
    const photoIdMatch = /images\.unsplash\.com\/([^?]+)/.exec(item.image);
    const originKey = photoIdMatch ? `unsplash:${photoIdMatch[1]}` : null;

    return {
      sectionKey: "selected_work",
      sectionLabel: "Selected Work",
      sectionOrder: 3,
      slotKey: `gallery_${num}`,
      slotLabel: `Gallery Image ${num} — ${item.title}`,
      slotOrder: index + 1,
      acceptedKind: "any",
      description: `Column ${colNum} · ${catName} (${item.aspect} framing). Accepts image or looping video.`,
      defaultStaticPath: item.image,
      defaultSourceOriginKey: originKey,
    };
  },
);

/**
 * Canonical section & slot definitions for the PSN Studio public website.
 * Stored in MariaDB (`media_slots`) using stable `(section_key, slot_key)` pairs.
 */
export const SECTION_SLOT_DEFINITIONS: readonly SectionSlotDefinition[] = [
  // 1. Hero (2 slots — both accept Image or Video)
  {
    sectionKey: "hero",
    sectionLabel: "Hero",
    sectionOrder: 1,
    slotKey: "background_visual",
    slotLabel: "Hero Background Visual",
    slotOrder: 1,
    acceptedKind: "any",
    description:
      "Optional ambient image or video layered behind the Hero Liquid Glass Ring. Restores default PrismFlow shader when unassigned.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "hero",
    sectionLabel: "Hero",
    sectionOrder: 1,
    slotKey: "main_hero_visual",
    slotLabel: "Hero Showreel Visual",
    slotOrder: 2,
    acceptedKind: "any",
    description:
      "Image or video reel opened from the Hero Play Showreel button.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },

  // 2. What We Create (9 slots — all accept Image or Video)
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "video_production_visual",
    slotLabel: "Card 01 — Video Production Visual",
    slotOrder: 1,
    acceptedKind: "any",
    description:
      "Optional background image or looping video inside the frosted 01 Video Production card.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "digital_marketing_visual",
    slotLabel: "Card 03 — Digital Marketing Visual",
    slotOrder: 2,
    acceptedKind: "any",
    description:
      "Optional background image or looping video inside the frosted 03 Digital Marketing card.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "capability_card_visuals",
    slotLabel: "Telemetry Device Screen Visual",
    slotOrder: 3,
    acceptedKind: "any",
    description:
      "Optional image or video inside the Live Creative Telemetry phone preview (defaults to live metrics UI).",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "spatial_01",
    slotLabel: "Spatial Gallery Visual 01",
    slotOrder: 4,
    acceptedKind: "any",
    description: "Plane 01 inside the center 3D Spatial Gallery tunnel.",
    defaultStaticPath: unsplash("photo-1501785888041-af3ef285b470"),
    defaultSourceOriginKey: "unsplash:photo-1501785888041-af3ef285b470",
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "spatial_02",
    slotLabel: "Spatial Gallery Visual 02",
    slotOrder: 5,
    acceptedKind: "any",
    description: "Plane 02 inside the center 3D Spatial Gallery tunnel.",
    defaultStaticPath: unsplash("photo-1487014679447-9f8336841d58"),
    defaultSourceOriginKey: "unsplash:photo-1487014679447-9f8336841d58",
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "spatial_03",
    slotLabel: "Spatial Gallery Visual 03",
    slotOrder: 6,
    acceptedKind: "any",
    description: "Plane 03 inside the center 3D Spatial Gallery tunnel.",
    defaultStaticPath: unsplash("photo-1506905925346-21bda4d32df4"),
    defaultSourceOriginKey: "unsplash:photo-1506905925346-21bda4d32df4",
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "spatial_04",
    slotLabel: "Spatial Gallery Visual 04",
    slotOrder: 7,
    acceptedKind: "any",
    description: "Plane 04 inside the center 3D Spatial Gallery tunnel.",
    defaultStaticPath: unsplash("photo-1517694712202-14dd9538aa97"),
    defaultSourceOriginKey: "unsplash:photo-1517694712202-14dd9538aa97",
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "spatial_05",
    slotLabel: "Spatial Gallery Visual 05",
    slotOrder: 8,
    acceptedKind: "any",
    description: "Plane 05 inside the center 3D Spatial Gallery tunnel.",
    defaultStaticPath: unsplash("photo-1460925895917-afdab827c52f"),
    defaultSourceOriginKey: "unsplash:photo-1460925895917-afdab827c52f",
  },
  {
    sectionKey: "what_we_create",
    sectionLabel: "What We Create",
    sectionOrder: 2,
    slotKey: "spatial_06",
    slotLabel: "Spatial Gallery Visual 06",
    slotOrder: 9,
    acceptedKind: "any",
    description: "Plane 06 inside the center 3D Spatial Gallery tunnel.",
    defaultStaticPath: unsplash("photo-1505761671935-60b3a7427bad"),
    defaultSourceOriginKey: "unsplash:photo-1505761671935-60b3a7427bad",
  },

  // 3. Selected Work — 18 individual gallery image/video positions across all 3 columns
  ...SELECTED_WORK_SLOTS,

  // 4. iPhone Portfolio — 4 independent category visuals (Image or Video)
  {
    sectionKey: "iphone_portfolio",
    sectionLabel: "iPhone Portfolio",
    sectionOrder: 4,
    slotKey: "brand_films",
    slotLabel: "Brand Films Visual",
    slotOrder: 1,
    acceptedKind: "any",
    description:
      "Optional ambient image or video behind the frosted editorial card when Brand Films is active.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "iphone_portfolio",
    sectionLabel: "iPhone Portfolio",
    sectionOrder: 4,
    slotKey: "product_commercials",
    slotLabel: "Product Commercials Visual",
    slotOrder: 2,
    acceptedKind: "any",
    description:
      "Optional ambient image or video behind the frosted editorial card when Product Commercials is active.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "iphone_portfolio",
    sectionLabel: "iPhone Portfolio",
    sectionOrder: 4,
    slotKey: "paid_social_campaigns",
    slotLabel: "Paid Social Campaigns Visual",
    slotOrder: 3,
    acceptedKind: "any",
    description:
      "Optional ambient image or video behind the frosted editorial card when Paid Social Campaigns is active.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
  {
    sectionKey: "iphone_portfolio",
    sectionLabel: "iPhone Portfolio",
    sectionOrder: 4,
    slotKey: "creative_direction",
    slotLabel: "Creative Direction Visual",
    slotOrder: 4,
    acceptedKind: "any",
    description:
      "Optional ambient image or video behind the frosted editorial card when Creative Direction is active.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },

  // 5. Cinematic Video (2 slots: main video/image + image-only poster)
  {
    sectionKey: "cinematic_video",
    sectionLabel: "Cinematic Video",
    sectionOrder: 5,
    slotKey: "main_video",
    slotLabel: "Main Video",
    slotOrder: 1,
    acceptedKind: "any",
    description:
      "16:9 landscape video (or fallback image) displayed in the scroll-to-fullscreen showcase.",
    defaultStaticPath: "/videos/uivitali_pindown_16x9.mp4",
    defaultSourceOriginKey: "local:videos/uivitali_pindown_16x9.mp4",
  },
  {
    sectionKey: "cinematic_video",
    sectionLabel: "Cinematic Video",
    sectionOrder: 5,
    slotKey: "video_poster",
    slotLabel: "Video Poster",
    slotOrder: 2,
    acceptedKind: "image",
    description:
      "Poster image displayed while the main landscape video buffers.",
    defaultStaticPath: null,
    defaultSourceOriginKey: "local:posters/uivitali_pindown_poster.jpg",
  },

  // 6. Review Marquee (image-only optional badge emblem; no fake client photos)
  {
    sectionKey: "review_marquee",
    sectionLabel: "Review Marquee",
    sectionOrder: 6,
    slotKey: "supported_review_images",
    slotLabel: "Review Badge Emblem",
    slotOrder: 1,
    acceptedKind: "image",
    description:
      "Optional small brand mark image for review cards (image-only; defaults to clean monogram badges).",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },

  // 7. Contact Feature Card (Image or Video)
  {
    sectionKey: "contact",
    sectionLabel: "Contact",
    sectionOrder: 7,
    slotKey: "contact_visual",
    slotLabel: "Contact Visual",
    slotOrder: 1,
    acceptedKind: "any",
    description:
      "Left-side portrait image or looping video inside the Contact feature card (defaults to PSN monogram surface).",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },

  // 8. Footer (Official Logo image-only + optional ambient visual)
  {
    sectionKey: "footer",
    sectionLabel: "Footer",
    sectionOrder: 8,
    slotKey: "official_logo",
    slotLabel: "Official PSN Logo",
    slotOrder: 1,
    acceptedKind: "image",
    description:
      "Official PSN Studio brand logo displayed in the Footer, Hero, and Navigation (image-only).",
    defaultStaticPath: "/brand/psn-studio-logo.png",
    defaultSourceOriginKey: "local:brand/psn-studio-logo.png",
  },
  {
    sectionKey: "footer",
    sectionLabel: "Footer",
    sectionOrder: 8,
    slotKey: "supported_footer_visuals",
    slotLabel: "Footer Ambient Visual",
    slotOrder: 2,
    acceptedKind: "any",
    description:
      "Optional subtle ambient image or video layered behind the dark Footer Globe environment.",
    defaultStaticPath: null,
    defaultSourceOriginKey: null,
  },
] as const;

const SUPERSEDED_SELECTED_WORK_SLOTS = [
  "gallery_images",
  "featured_project_visuals",
  "category_visuals",
];

/**
 * Idempotently ensures all canonical section slots exist in MariaDB without
 * overwriting existing user asset assignments.
 */
export async function syncDefaultMediaSlots(db: AppDatabase): Promise<number> {
  if (SECTION_SLOT_DEFINITIONS.length === 0) return 0;

  // Clean up Stage 1 coarse placeholder slots in selected_work only if unassigned
  await db
    .delete(mediaSlots)
    .where(
      and(
        eq(mediaSlots.sectionKey, "selected_work"),
        inArray(mediaSlots.slotKey, SUPERSEDED_SELECTED_WORK_SLOTS),
        isNull(mediaSlots.assetId),
      ),
    );

  await db
    .insert(mediaSlots)
    .values(
      SECTION_SLOT_DEFINITIONS.map((def) => ({
        sectionKey: def.sectionKey,
        slotKey: def.slotKey,
        sectionLabel: def.sectionLabel,
        slotLabel: def.slotLabel,
        description: def.description,
        acceptedKind: def.acceptedKind,
        sectionOrder: def.sectionOrder,
        slotOrder: def.slotOrder,
        defaultStaticPath: def.defaultStaticPath,
      })),
    )
    .onDuplicateKeyUpdate({
      set: {
        sectionLabel: sql`VALUES(section_label)`,
        slotLabel: sql`VALUES(slot_label)`,
        description: sql`VALUES(description)`,
        acceptedKind: sql`VALUES(accepted_kind)`,
        sectionOrder: sql`VALUES(section_order)`,
        slotOrder: sql`VALUES(slot_order)`,
        defaultStaticPath: sql`VALUES(default_static_path)`,
      },
    });

  return SECTION_SLOT_DEFINITIONS.length;
}

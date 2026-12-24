import { Hero } from "@/components/hero/Hero";
import { CinematicVideoSection } from "@/components/sections/CinematicVideoSection";
import { ContactInquirySection } from "@/components/sections/ContactInquirySection";
import { FaqSection } from "@/components/sections/FaqSection";
import { FooterSection } from "@/components/sections/FooterSection";
import { PortfolioShowcase } from "@/components/sections/PortfolioShowcase";
import { StudioCapabilities } from "@/components/sections/StudioCapabilities";
import { TestimonialMarqueeSection } from "@/components/sections/TestimonialMarqueeSection";
import { TransitionMetrics } from "@/components/sections/TransitionMetrics";
import { WhatWeCreate } from "@/components/sections/WhatWeCreate";
import { UnifiedPrismBackdrop } from "@/components/site/UnifiedPrismBackdrop";
import type { SpatialItem } from "@/components/spatial-gallery";
import {
  portfolioItems,
  type PortfolioCategoryId,
  type PortfolioItem,
} from "@/data/portfolio";
import { getCmsSlot, type ResolvedSlotMedia } from "@/lib/cms-media";
import { getPublicCmsMediaMap } from "@/server/cms/publicMedia";
import { getPublicTestimonials } from "@/server/cms/publicTestimonials";

export default async function Home() {
  const [cmsMedia, publicTestimonials] = await Promise.all([
    getPublicCmsMediaMap(),
    getPublicTestimonials(),
  ]);

  const officialLogo = getCmsSlot(cmsMedia, "footer", "official_logo");
  const officialLogoSrc =
    officialLogo && officialLogo.kind === "image" ? officialLogo.src : null;

  const heroBackground = getCmsSlot(cmsMedia, "hero", "background_visual");
  const heroShowreel = getCmsSlot(cmsMedia, "hero", "main_hero_visual");

  const videoProductionMedia = getCmsSlot(
    cmsMedia,
    "what_we_create",
    "video_production_visual",
  );
  const digitalMarketingMedia = getCmsSlot(
    cmsMedia,
    "what_we_create",
    "digital_marketing_visual",
  );
  const telemetryMedia = getCmsSlot(
    cmsMedia,
    "what_we_create",
    "capability_card_visuals",
  );

  // Build Spatial Gallery items from CMS slots (`what_we_create.spatial_01..06`
  // + imported `selected_work.gallery_*`) so planes load from self-hosted media
  // and respond immediately to Admin replacements.
  const spatialItems: SpatialItem[] = [];
  for (let i = 1; i <= 6; i += 1) {
    const key = `spatial_${String(i).padStart(2, "0")}`;
    const resolved = getCmsSlot(cmsMedia, "what_we_create", key);
    if (!resolved) continue;
    spatialItems.push({
      src: resolved.src,
      type: resolved.kind,
      poster: resolved.poster ?? resolved.fallbackSrc ?? undefined,
      alt: resolved.filename ?? `Spatial Gallery Visual ${i}`,
    });
  }
  const supplementalGallerySlots = [
    "gallery_04",
    "gallery_08",
    "gallery_09",
    "gallery_12",
    "gallery_15",
    "gallery_16",
    "gallery_17",
    "gallery_18",
  ];
  for (const key of supplementalGallerySlots) {
    const resolved = getCmsSlot(cmsMedia, "selected_work", key);
    if (!resolved) continue;
    spatialItems.push({
      src: resolved.src,
      type: resolved.kind,
      poster: resolved.poster ?? resolved.fallbackSrc ?? undefined,
      alt: resolved.filename ?? "PSN Studio Showcase",
    });
  }

  // Bind every single one of the 18 Selected Work gallery cards to its own DB slot
  const dynamicPortfolioItems: PortfolioItem[] = portfolioItems.map(
    (item, idx) => {
      const slotKey = `gallery_${String(idx + 1).padStart(2, "0")}`;
      const assigned = getCmsSlot(cmsMedia, "selected_work", slotKey);
      return assigned ? { ...item, cmsMedia: assigned } : item;
    },
  );

  // Bind each of the 4 iPhone Portfolio categories independently
  const iphoneCategoryMedia: Partial<
    Record<PortfolioCategoryId, ResolvedSlotMedia | null>
  > = {
    "brand-films": getCmsSlot(cmsMedia, "iphone_portfolio", "brand_films"),
    commercials: getCmsSlot(
      cmsMedia,
      "iphone_portfolio",
      "product_commercials",
    ),
    "paid-social": getCmsSlot(
      cmsMedia,
      "iphone_portfolio",
      "paid_social_campaigns",
    ),
    "creative-direction": getCmsSlot(
      cmsMedia,
      "iphone_portfolio",
      "creative_direction",
    ),
  };

  const cinematicMainMedia = getCmsSlot(
    cmsMedia,
    "cinematic_video",
    "main_video",
  );
  const cinematicPosterMedia = getCmsSlot(
    cmsMedia,
    "cinematic_video",
    "video_poster",
  );
  const reviewBadgeMedia = getCmsSlot(
    cmsMedia,
    "review_marquee",
    "supported_review_images",
  );
  const contactVisualMedia = getCmsSlot(cmsMedia, "contact", "contact_visual");
  const footerAmbientMedia = getCmsSlot(
    cmsMedia,
    "footer",
    "supported_footer_visuals",
  );

  return (
    <main className="flex flex-1 flex-col bg-[#F4F5F0] text-[#030903]">
      {/* Dark forest-green PrismFlow zone transitioning smoothly into soft ash.
          `z-10` establishes an explicit stacking context so the viewport-locked
          fixed UnifiedPrismBackdrop (z-0) stays rock-steady during rapid scroll
          while sitting strictly beneath the permanent light canvas (z-20). */}
      <div
        data-dark-to-light-zone
        className="relative z-10 w-full bg-[#030903]"
      >
        <UnifiedPrismBackdrop enableHeroRing={!heroBackground} />
        <Hero
          backgroundMedia={heroBackground}
          showreelMedia={heroShowreel}
          logoSrc={officialLogoSrc}
        />
        <TransitionMetrics />
        <WhatWeCreate
          videoProductionMedia={videoProductionMedia}
          digitalMarketingMedia={digitalMarketingMedia}
          spatialItems={spatialItems.length >= 6 ? spatialItems : undefined}
        />
      </div>

      {/* Permanent soft ash/white surface (#F4F5F0 / #EAEDE5) for all subsequent
          sections (Capabilities, Portfolio Showcase, Cinematic Video, Reviews, Contact, Footer) */}
      <div
        data-light-canvas
        className="psn-light-canvas relative z-20 w-full flex-1"
      >
        <StudioCapabilities telemetryMedia={telemetryMedia} />
        <PortfolioShowcase
          items={dynamicPortfolioItems}
          categoryMedia={iphoneCategoryMedia}
        />
        <CinematicVideoSection
          mainMedia={cinematicMainMedia}
          posterMedia={cinematicPosterMedia}
        />
        <TestimonialMarqueeSection
          rows={publicTestimonials.rows}
          totalPublished={publicTestimonials.totalPublished}
          badgeImage={reviewBadgeMedia}
        />
        <ContactInquirySection visualMedia={contactVisualMedia} />
        <FaqSection />
        <FooterSection
          logoMedia={officialLogo}
          ambientMedia={footerAmbientMedia}
        />
      </div>
    </main>
  );
}

export type PortfolioMediaType = "image" | "video";

export type PortfolioCategoryId =
  | "brand-films"
  | "commercials"
  | "paid-social"
  | "creative-direction";

export type PortfolioAspect =
  | "portrait"
  | "tall"
  | "square"
  | "landscape"
  | "wide";

export type PortfolioWidthVariant = "full" | "inset-right" | "inset-left" | "compact";

export type PortfolioRadiusVariant = "md" | "lg" | "xl";

export interface PortfolioCategory {
  id: PortfolioCategoryId;
  indexLabel: string;
  label: string;
  /** Primary Space Grotesk title segment */
  titleLead: string;
  /** Selective Playfair Display Italic emphasis segment */
  titleAccent: string;
  description: string;
}

/**
 * Centralized portfolio item schema structured for future Admin Panel / CMS
 * management (titles, categories, media URLs, types, ordering, and featured state).
 */
export interface PortfolioItem {
  id: string;
  title: string;
  category: PortfolioCategoryId;
  image: string;
  /** Optional playable reel URL when mediaType === "video" */
  video?: string;
  mediaType: PortfolioMediaType;
  displayOrder: number;
  featured: boolean;
  visible?: boolean;
  /** Visual composition controls for asymmetric multi-column framing */
  aspect: PortfolioAspect;
  widthVariant?: PortfolioWidthVariant;
  radiusVariant?: PortfolioRadiusVariant;
  objectPosition?: string;
  /** Preferred desktop column lane (0 = left, 1 = center, 2 = right) */
  column?: 0 | 1 | 2;
  client?: string;
  year?: string;
}

export const portfolioCategories: readonly PortfolioCategory[] = [
  {
    id: "brand-films",
    indexLabel: "01",
    label: "Brand Films",
    titleLead: "Brand",
    titleAccent: "Films",
    description:
      "Cinematic launch stories and founder documentaries crafted to command attention and build lasting brand gravity.",
  },
  {
    id: "commercials",
    indexLabel: "02",
    label: "Product Commercials",
    titleLead: "Product",
    titleAccent: "Commercials",
    description:
      "Precision-lit commercial spots and tactile macro visuals engineered to elevate every contour of your product.",
  },
  {
    id: "paid-social",
    indexLabel: "03",
    label: "Paid Social",
    titleLead: "Paid Social",
    titleAccent: "Campaigns",
    description:
      "Scroll-stopping performance creative uniting cinema craft with three-second hooks and measurable conversion lift.",
  },
  {
    id: "creative-direction",
    indexLabel: "04",
    label: "Creative Direction",
    titleLead: "Creative",
    titleAccent: "Direction",
    description:
      "Cohesive campaign worlds, art direction, and signature color treatments built to make ambitious brands unmistakable.",
  },
] as const;

const unsplash = (id: string, w = 960) =>
  `https://images.unsplash.com/${id}?w=${w}&q=82&auto=format&fit=crop`;

/**
 * Curated temporary development portfolio items using verified high-resolution
 * photography with tailored crops, aspect ratios, widths, and corner radii.
 * Replace with CMS / Admin Panel payloads when backend integration begins.
 */
export const portfolioItems: readonly PortfolioItem[] = [
  // -------------------- 01. BRAND FILMS --------------------
  {
    id: "work-01",
    title: "Solis Acoustic Film",
    category: "brand-films",
    image: unsplash("photo-1492691527719-9d1e07e534b4", 1040),
    mediaType: "video",
    displayOrder: 1,
    featured: true,
    visible: true,
    aspect: "portrait",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "50% 35%",
    column: 0,
    client: "Solis Audio",
    year: "2026",
  },
  {
    id: "work-02",
    title: "Alpine Launch Sequence",
    category: "brand-films",
    image: unsplash("photo-1506905925346-21bda4d32df4", 960),
    mediaType: "video",
    displayOrder: 2,
    featured: true,
    visible: true,
    aspect: "tall",
    widthVariant: "inset-right",
    radiusVariant: "lg",
    objectPosition: "45% 50%",
    column: 1,
    client: "Peak Outdoor",
    year: "2026",
  },
  {
    id: "work-03",
    title: "Dawn Summit Anthem",
    category: "brand-films",
    image: unsplash("photo-1501785888041-af3ef285b470", 880),
    mediaType: "image",
    displayOrder: 3,
    featured: false,
    visible: true,
    aspect: "square",
    widthVariant: "full",
    radiusVariant: "md",
    objectPosition: "62% 42%",
    column: 2,
    client: "Nordik Travel",
    year: "2026",
  },
  {
    id: "work-04",
    title: "Atelier Monolith Story",
    category: "brand-films",
    image: unsplash("photo-1486406146926-c627a92ad1ab", 960),
    mediaType: "image",
    displayOrder: 4,
    featured: false,
    visible: true,
    aspect: "landscape",
    widthVariant: "inset-left",
    radiusVariant: "lg",
    objectPosition: "50% 25%",
    column: 0,
    client: "Atelier Forma",
    year: "2026",
  },

  // -------------------- 02. PRODUCT COMMERCIALS --------------------
  {
    id: "work-05",
    title: "Nordik Horizon Spot",
    category: "commercials",
    image: unsplash("photo-1503376780353-7e6692767b70", 1040),
    mediaType: "video",
    displayOrder: 5,
    featured: true,
    visible: true,
    aspect: "landscape",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "52% 55%",
    column: 1,
    client: "Nordik Mobility",
    year: "2026",
  },
  {
    id: "work-06",
    title: "Minimal Objects Study",
    category: "commercials",
    image: unsplash("photo-1523275335684-37898b6baf30", 900),
    mediaType: "image",
    displayOrder: 6,
    featured: true,
    visible: true,
    aspect: "portrait",
    widthVariant: "compact",
    radiusVariant: "lg",
    objectPosition: "48% 50%",
    column: 2,
    client: "Chronos",
    year: "2026",
  },
  {
    id: "work-07",
    title: "Acoustic Form Close-Up",
    category: "commercials",
    image: unsplash("photo-1505740420928-5e560c06d30e", 960),
    mediaType: "image",
    displayOrder: 7,
    featured: false,
    visible: true,
    aspect: "square",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "50% 48%",
    column: 0,
    client: "Solis Audio",
    year: "2026",
  },
  {
    id: "work-08",
    title: "Botanical Essence Cut",
    category: "commercials",
    image: unsplash("photo-1490750967868-88aa4486c946", 900),
    mediaType: "video",
    displayOrder: 8,
    featured: false,
    visible: true,
    aspect: "portrait",
    widthVariant: "inset-right",
    radiusVariant: "md",
    objectPosition: "55% 40%",
    column: 2,
    client: "Kova Botanicals",
    year: "2025",
  },

  // -------------------- 03. PAID SOCIAL CAMPAIGNS --------------------
  {
    id: "work-09",
    title: "Vespera Editorial Reel",
    category: "paid-social",
    image: unsplash("photo-1534528741775-53994a69daeb", 880),
    mediaType: "video",
    displayOrder: 9,
    featured: true,
    visible: true,
    aspect: "tall",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "50% 22%",
    column: 1,
    client: "Vespera Optics",
    year: "2026",
  },
  {
    id: "work-10",
    title: "Aurelia Skincare Lookbook",
    category: "paid-social",
    image: unsplash("photo-1616394584738-fc6e612e71b9", 880),
    mediaType: "image",
    displayOrder: 10,
    featured: true,
    visible: true,
    aspect: "portrait",
    widthVariant: "inset-left",
    radiusVariant: "lg",
    objectPosition: "50% 30%",
    column: 0,
    client: "Aurelia Lab",
    year: "2026",
  },
  {
    id: "work-11",
    title: "Monochrome Silhouette",
    category: "paid-social",
    image: unsplash("photo-1515886657613-9f3515b0c78f", 860),
    mediaType: "video",
    displayOrder: 11,
    featured: false,
    visible: true,
    aspect: "tall",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "50% 18%",
    column: 2,
    client: "Maison Noor",
    year: "2026",
  },
  {
    id: "work-12",
    title: "Tide & Motion Teaser",
    category: "paid-social",
    image: unsplash("photo-1518837695005-2083093ee35b", 960),
    mediaType: "image",
    displayOrder: 12,
    featured: false,
    visible: true,
    aspect: "wide",
    widthVariant: "full",
    radiusVariant: "md",
    objectPosition: "45% 60%",
    column: 1,
    client: "Aether Surf",
    year: "2026",
  },

  // -------------------- 04. CREATIVE DIRECTION --------------------
  {
    id: "work-13",
    title: "Studio Lighting System",
    category: "creative-direction",
    image: unsplash("photo-1516035069371-29a1b244cc32", 960),
    mediaType: "image",
    displayOrder: 13,
    featured: true,
    visible: true,
    aspect: "landscape",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "48% 52%",
    column: 0,
    client: "PSN Originals",
    year: "2026",
  },
  {
    id: "work-14",
    title: "Coastal Architecture Study",
    category: "creative-direction",
    image: unsplash("photo-1487014679447-9f8336841d58", 960),
    mediaType: "image",
    displayOrder: 14,
    featured: false,
    visible: true,
    aspect: "portrait",
    widthVariant: "inset-right",
    radiusVariant: "lg",
    objectPosition: "50% 35%",
    column: 2,
    client: "Forma Living",
    year: "2026",
  },
  {
    id: "work-15",
    title: "Forest Canopy Treatment",
    category: "creative-direction",
    image: unsplash("photo-1441974231531-c6227db76b6e", 960),
    mediaType: "image",
    displayOrder: 15,
    featured: true,
    visible: true,
    aspect: "portrait",
    widthVariant: "full",
    radiusVariant: "xl",
    objectPosition: "55% 45%",
    column: 1,
    client: "Verdant Co.",
    year: "2026",
  },
  {
    id: "work-16",
    title: "Kinetic Horizon Grade",
    category: "creative-direction",
    image: unsplash("photo-1469474968028-56623f02e42e", 960),
    mediaType: "video",
    displayOrder: 16,
    featured: false,
    visible: true,
    aspect: "square",
    widthVariant: "compact",
    radiusVariant: "lg",
    objectPosition: "40% 50%",
    column: 0,
    client: "Luma Studio",
    year: "2026",
  },
  {
    id: "work-17",
    title: "Nocturne Motion Study",
    category: "creative-direction",
    image: unsplash("photo-1519681393784-d120267933ba", 960),
    mediaType: "image",
    displayOrder: 17,
    featured: false,
    visible: true,
    aspect: "landscape",
    widthVariant: "full",
    radiusVariant: "lg",
    objectPosition: "50% 38%",
    column: 2,
    client: "Kinetix EV",
    year: "2026",
  },
  {
    id: "work-18",
    title: "Sunlit Editorial Grade",
    category: "creative-direction",
    image: unsplash("photo-1507525428034-b723cf961d3e", 960),
    mediaType: "video",
    displayOrder: 18,
    featured: false,
    visible: true,
    aspect: "square",
    widthVariant: "inset-left",
    radiusVariant: "xl",
    objectPosition: "50% 62%",
    column: 1,
    client: "Halo Tech",
    year: "2026",
  },
];

/** Returns publicly visible items sorted by admin `displayOrder`. */
export function getVisiblePortfolioItems(
  items: readonly PortfolioItem[] = portfolioItems,
): PortfolioItem[] {
  return items
    .filter((item) => item.visible !== false)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

/**
 * Distributes sorted items into N balanced vertical columns while preserving
 * top-to-bottom chapter progression for scroll-linked category coordination.
 */
export function getPortfolioColumns(
  items: readonly PortfolioItem[] = portfolioItems,
  columnCount: 2 | 3 = 3,
): PortfolioItem[][] {
  const ordered = getVisiblePortfolioItems(items);
  const cols: PortfolioItem[][] = Array.from({ length: columnCount }, () => []);

  ordered.forEach((item, idx) => {
    const lane =
      columnCount === 3 && item.column !== undefined
        ? item.column
        : idx % columnCount;
    cols[lane]!.push(item);
  });

  return cols;
}

/** Returns items belonging to a single category sorted by `displayOrder`. */
export function getItemsByCategory(
  category: PortfolioCategoryId,
  items: readonly PortfolioItem[] = portfolioItems,
): PortfolioItem[] {
  return getVisiblePortfolioItems(items).filter(
    (item) => item.category === category,
  );
}

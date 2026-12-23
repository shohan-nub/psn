export type PortfolioMediaType = "image" | "video";

export type PortfolioAspectRatio =
  | "cinema"
  | "wide"
  | "landscape"
  | "square"
  | "portrait";

/**
 * Centralized portfolio data schema structured for future Admin Panel / CMS
 * management (title, category, image, video, media type, sort order,
 * visibility, featured flag, aspect proportion, and row assignment).
 */
export interface PortfolioItem {
  id: string;
  title: string;
  category: string;
  type: PortfolioMediaType;
  /** Primary playable or displayable media URL */
  src: string;
  /** Image asset URL (also serves as poster frame for video items) */
  image?: string;
  /** Video asset URL (populated when type === "video") */
  video?: string;
  /** Ascending display sort order */
  order: number;
  /** Toggles public frontend visibility */
  visible: boolean;
  /** Marks flagship featured portfolio work */
  featured: boolean;
  /** Controls editorial frame width/proportion inside each horizontal strip */
  aspect: PortfolioAspectRatio;
  /** Optional explicit showcase row assignment (1–3) */
  row?: 1 | 2 | 3;
  client?: string;
  year?: string;
}

const unsplash = (id: string, w = 960) =>
  `https://images.unsplash.com/${id}?w=${w}&q=82&auto=format&fit=crop`;

/**
 * Temporary curated development media assets (legitimate Unsplash photography
 * and public Google Cloud Storage / MDN CC0 sample videos). Replace with
 * Studio CMS / Admin API payloads when backend integration begins.
 */
export const portfolioItems: PortfolioItem[] = [
  // ---------------- ROW 1 (Moves Left — Flagship Cinema & Brand Films) ----------------
  {
    id: "project-01",
    title: "Solis Acoustic Film",
    category: "Brand Film",
    type: "video",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    video:
      "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    image: unsplash("photo-1492691527719-9d1e07e534b4"),
    order: 1,
    visible: true,
    featured: true,
    aspect: "cinema",
    row: 1,
    client: "Solis Audio",
    year: "2026",
  },
  {
    id: "project-02",
    title: "Vespera Editorial Portrait",
    category: "Creative Direction",
    type: "image",
    src: unsplash("photo-1534528741775-53994a69daeb", 720),
    image: unsplash("photo-1534528741775-53994a69daeb", 720),
    order: 2,
    visible: true,
    featured: false,
    aspect: "portrait",
    row: 1,
    client: "Vespera Optics",
    year: "2026",
  },
  {
    id: "project-03",
    title: "Nordik Horizon Spot",
    category: "Commercial",
    type: "image",
    src: unsplash("photo-1503376780353-7e6692767b70"),
    image: unsplash("photo-1503376780353-7e6692767b70"),
    order: 3,
    visible: true,
    featured: true,
    aspect: "landscape",
    row: 1,
    client: "Nordik Mobility",
    year: "2026",
  },
  {
    id: "project-04",
    title: "Botanical Essence Cut",
    category: "Product Video",
    type: "video",
    src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    video:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    image: unsplash("photo-1490750967868-88aa4486c946", 760),
    order: 4,
    visible: true,
    featured: false,
    aspect: "square",
    row: 1,
    client: "Kova Botanicals",
    year: "2025",
  },
  {
    id: "project-05",
    title: "Atelier Monolith Campaign",
    category: "Art Direction",
    type: "image",
    src: unsplash("photo-1486406146926-c627a92ad1ab"),
    image: unsplash("photo-1486406146926-c627a92ad1ab"),
    order: 5,
    visible: true,
    featured: false,
    aspect: "wide",
    row: 1,
    client: "Atelier Forma",
    year: "2026",
  },
  {
    id: "project-06",
    title: "Studio Lighting Reel",
    category: "Cinematography",
    type: "image",
    src: unsplash("photo-1516035069371-29a1b244cc32"),
    image: unsplash("photo-1516035069371-29a1b244cc32"),
    order: 6,
    visible: true,
    featured: false,
    aspect: "landscape",
    row: 1,
    client: "PSN Originals",
    year: "2026",
  },

  // ---------------- ROW 2 (Moves Right — Expressive Counter-Flow) ----------------
  {
    id: "project-07",
    title: "Aurelia Skincare Lookbook",
    category: "Product Campaign",
    type: "image",
    src: unsplash("photo-1616394584738-fc6e612e71b9", 720),
    image: unsplash("photo-1616394584738-fc6e612e71b9", 720),
    order: 7,
    visible: true,
    featured: false,
    aspect: "portrait",
    row: 2,
    client: "Aurelia Lab",
    year: "2026",
  },
  {
    id: "project-08",
    title: "Velocity Motion Anthem",
    category: "Video Production",
    type: "video",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    video:
      "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
    image: unsplash("photo-1519681393784-d120267933ba"),
    order: 8,
    visible: true,
    featured: true,
    aspect: "wide",
    row: 2,
    client: "Kinetix EV",
    year: "2026",
  },
  {
    id: "project-09",
    title: "Minimal Objects Study",
    category: "Brand Identity",
    type: "image",
    src: unsplash("photo-1523275335684-37898b6baf30", 760),
    image: unsplash("photo-1523275335684-37898b6baf30", 760),
    order: 9,
    visible: true,
    featured: false,
    aspect: "square",
    row: 2,
    client: "Chronos",
    year: "2025",
  },
  {
    id: "project-10",
    title: "Alpine Launch Sequence",
    category: "Commercial Film",
    type: "image",
    src: unsplash("photo-1506905925346-21bda4d32df4"),
    image: unsplash("photo-1506905925346-21bda4d32df4"),
    order: 10,
    visible: true,
    featured: true,
    aspect: "cinema",
    row: 2,
    client: "Peak Outdoor",
    year: "2026",
  },
  {
    id: "project-11",
    title: "Ignite Social Teaser",
    category: "Paid Social",
    type: "video",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    video:
      "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    image: unsplash("photo-1501785888041-af3ef285b470"),
    order: 11,
    visible: true,
    featured: false,
    aspect: "landscape",
    row: 2,
    client: "Volt Drink",
    year: "2026",
  },
  {
    id: "project-12",
    title: "Monochrome Silhouette",
    category: "Fashion Direction",
    type: "image",
    src: unsplash("photo-1515886657613-9f3515b0c78f", 720),
    image: unsplash("photo-1515886657613-9f3515b0c78f", 720),
    order: 12,
    visible: true,
    featured: false,
    aspect: "portrait",
    row: 2,
    client: "Maison Noor",
    year: "2025",
  },

  // ---------------- ROW 3 (Moves Left — Nimble Performance & Editorial) ----------------
  {
    id: "project-13",
    title: "Coastal Architecture Spot",
    category: "Brand Story",
    type: "image",
    src: unsplash("photo-1487014679447-9f8336841d58"),
    image: unsplash("photo-1487014679447-9f8336841d58"),
    order: 13,
    visible: true,
    featured: false,
    aspect: "landscape",
    row: 3,
    client: "Forma Living",
    year: "2026",
  },
  {
    id: "project-14",
    title: "Kinetic Launch Trailer",
    category: "Video Production",
    type: "video",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    video:
      "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
    image: unsplash("photo-1469474968028-56623f02e42e"),
    order: 14,
    visible: true,
    featured: true,
    aspect: "cinema",
    row: 3,
    client: "Luma Studio",
    year: "2026",
  },
  {
    id: "project-15",
    title: "Acoustic Form Close-Up",
    category: "Product Stills",
    type: "image",
    src: unsplash("photo-1505740420928-5e560c06d30e", 760),
    image: unsplash("photo-1505740420928-5e560c06d30e", 760),
    order: 15,
    visible: true,
    featured: false,
    aspect: "square",
    row: 3,
    client: "Solis Audio",
    year: "2026",
  },
  {
    id: "project-16",
    title: "Tide & Motion Commercial",
    category: "Digital Campaign",
    type: "image",
    src: unsplash("photo-1518837695005-2083093ee35b"),
    image: unsplash("photo-1518837695005-2083093ee35b"),
    order: 16,
    visible: true,
    featured: false,
    aspect: "wide",
    row: 3,
    client: "Aether Surf",
    year: "2025",
  },
  {
    id: "project-17",
    title: "Forest Canopy Treatment",
    category: "Color Grading",
    type: "image",
    src: unsplash("photo-1441974231531-c6227db76b6e", 720),
    image: unsplash("photo-1441974231531-c6227db76b6e", 720),
    order: 17,
    visible: true,
    featured: false,
    aspect: "portrait",
    row: 3,
    client: "Verdant Co.",
    year: "2026",
  },
  {
    id: "project-18",
    title: "High-Impact Cutdown",
    category: "Performance Ads",
    type: "video",
    src: "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    video:
      "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4",
    image: unsplash("photo-1507525428034-b723cf961d3e"),
    order: 18,
    visible: true,
    featured: false,
    aspect: "landscape",
    row: 3,
    client: "Halo Tech",
    year: "2026",
  },
];

/** Returns only publicly visible portfolio items sorted by admin `order`. */
export function getVisiblePortfolioItems(
  items: readonly PortfolioItem[] = portfolioItems,
): PortfolioItem[] {
  return items
    .filter((item) => item.visible)
    .sort((a, b) => a.order - b.order);
}

/** Returns featured visible items sorted by `order`. */
export function getFeaturedPortfolioItems(
  items: readonly PortfolioItem[] = portfolioItems,
): PortfolioItem[] {
  return getVisiblePortfolioItems(items).filter((item) => item.featured);
}

/**
 * Distributes visible, ordered portfolio items into 3 balanced horizontal rows.
 * Respects explicit `row` assignments and round-robins any unassigned items so
 * future Admin Panel additions automatically flow into the marquee gallery.
 */
export function getPortfolioRows(
  items: readonly PortfolioItem[] = portfolioItems,
): [PortfolioItem[], PortfolioItem[], PortfolioItem[]] {
  const visible = getVisiblePortfolioItems(items);
  const rows: [PortfolioItem[], PortfolioItem[], PortfolioItem[]] = [[], [], []];

  visible.forEach((item, index) => {
    const targetRow = item.row ? item.row - 1 : index % 3;
    rows[targetRow]!.push(item);
  });

  return rows;
}

import type {
  TestimonialCategory,
  TestimonialMarqueeRow,
} from "@/db/schema/testimonials";

export const TESTIMONIAL_CATEGORIES: readonly TestimonialCategory[] = [
  "Brand Film",
  "Product Commercial",
  "Paid Social",
  "Creative Direction",
  "Brand Identity",
  "General",
] as const;

export const TESTIMONIAL_MARQUEE_ROWS: readonly {
  value: TestimonialMarqueeRow;
  label: string;
  shortLabel: string;
}[] = [
  {
    value: "auto",
    label: "Automatic distribution",
    shortLabel: "Auto",
  },
  {
    value: "row_1",
    label: "Row 1 (Right → Left)",
    shortLabel: "Row 1",
  },
  {
    value: "row_2",
    label: "Row 2 (Left → Right)",
    shortLabel: "Row 2",
  },
  {
    value: "row_3",
    label: "Row 3 (Right → Left)",
    shortLabel: "Row 3",
  },
] as const;

export interface PublicTestimonial {
  id: number;
  reviewerName: string;
  reviewerRole: string;
  companyName: string;
  reviewText: string;
  category: TestimonialCategory;
  rating: number;
  profileImageUrl: string | null;
  marqueeRow: TestimonialMarqueeRow;
  displayOrder: number;
  isFeatured: boolean;
  isPlaceholder: boolean;
  isVerified: boolean;
  widthVariant: "standard" | "wide";
}

export type PublicTestimonialRows = readonly [
  readonly PublicTestimonial[],
  readonly PublicTestimonial[],
  readonly PublicTestimonial[],
];

/**
 * Generates clean 2-character initials for a reviewer when no profile photo exists.
 * Handles placeholder numbers cleanly (e.g. "[Placeholder 04]" -> "04") without
 * inventing fake identities.
 */
export function getReviewerInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "PS";

  const placeholderNum = /placeholder\s*#?(\d{1,2})/i.exec(trimmed);
  if (placeholderNum?.[1]) {
    return placeholderNum[1].padStart(2, "0");
  }

  const cleaned = trimmed.replace(/\[[^\]]*\]/g, " ").trim();
  const words = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean);

  if (words.length === 0) return "PS";
  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }
  return `${words[0]![0]}${words[words.length - 1]![0]}`.toUpperCase();
}

/**
 * Formats designation and company name cleanly when either or both are present.
 */
export function formatReviewerMeta(role: string, company: string): {
  role: string;
  company: string;
} {
  return {
    role: role.trim(),
    company: company.trim(),
  };
}

/**
 * Distributes published testimonials across the 3 marquee rows while honoring
 * explicit `row_1` / `row_2` / `row_3` assignments, balancing `auto` entries
 * across the shortest lanes, and preserving `displayOrder ASC, id ASC` ordering.
 */
export function distributeTestimonialsIntoRows(
  items: readonly PublicTestimonial[],
): [PublicTestimonial[], PublicTestimonial[], PublicTestimonial[]] {
  const sorted = [...items].sort((a, b) => {
    if (a.displayOrder !== b.displayOrder) {
      return a.displayOrder - b.displayOrder;
    }
    return a.id - b.id;
  });

  const rows: [PublicTestimonial[], PublicTestimonial[], PublicTestimonial[]] =
    [[], [], []];
  const autoPool: PublicTestimonial[] = [];

  for (const item of sorted) {
    if (item.marqueeRow === "row_1") {
      rows[0].push(item);
    } else if (item.marqueeRow === "row_2") {
      rows[1].push(item);
    } else if (item.marqueeRow === "row_3") {
      rows[2].push(item);
    } else {
      autoPool.push(item);
    }
  }

  for (const item of autoPool) {
    let targetIdx = 0;
    if (rows[1].length < rows[targetIdx].length) targetIdx = 1;
    if (rows[2].length < rows[targetIdx].length) targetIdx = 2;
    rows[targetIdx].push(item);
  }

  for (const lane of rows) {
    lane.sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return a.id - b.id;
    });
  }

  return rows;
}

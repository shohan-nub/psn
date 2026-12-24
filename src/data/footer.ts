export interface FooterNavLink {
  label: string;
  href: string;
}

export interface FooterSocialLink {
  label: string;
  href: string;
}

export interface GlobeHub {
  city: string;
  lat: number;
  lon: number;
  accent?: "lime" | "soft-lime";
}

export const FOOTER_COPY = {
  statementLead: "Creative Ideas.",
  statementItalic: "Cinematic",
  statementTail: "Execution.",
  supportingText:
    "We build visual experiences and campaigns that help ambitious brands stand out.",
  ctaPromptLead: "Have something in mind?",
  ctaPromptAction: "Let's make it happen.",
  ctaLabel: "Start a Project",
  ctaHref: "#contact",
  globeEyebrow: "GLOBAL REACH · PSN STUDIO",
  globeHint: "Drag to rotate",
  copyright: "© 2026 PSN Studio. All rights reserved.",
} as const;

export const FOOTER_NAV_LINKS: readonly FooterNavLink[] = [
  { label: "Projects", href: "#work" },
  { label: "Services", href: "#services" },
  { label: "About", href: "#capabilities" },
  { label: "Contact", href: "#contact" },
] as const;

/**
 * Intentionally empty until live PSN Studio social profile URLs are configured.
 * Add verified `{ label, href }` entries here when ready.
 */
export const FOOTER_SOCIAL_LINKS: readonly FooterSocialLink[] = [];

/**
 * Geographic coordinates for subtle great-circle creative-network arcs on the
 * footer 3D globe (purely decorative city coordinates — zero invented people).
 */
export const FOOTER_GLOBE_HUBS: readonly GlobeHub[] = [
  { city: "Dhaka", lat: 23.81, lon: 90.41, accent: "lime" },
  { city: "Dubai", lat: 25.2, lon: 55.27, accent: "soft-lime" },
  { city: "London", lat: 51.51, lon: -0.13, accent: "lime" },
  { city: "New York", lat: 40.71, lon: -74.01, accent: "soft-lime" },
  { city: "Los Angeles", lat: 34.05, lon: -118.24, accent: "lime" },
  { city: "Berlin", lat: 52.52, lon: 13.4, accent: "soft-lime" },
  { city: "Singapore", lat: 1.35, lon: 103.82, accent: "lime" },
  { city: "Tokyo", lat: 35.68, lon: 139.65, accent: "soft-lime" },
  { city: "Sydney", lat: -33.87, lon: 151.21, accent: "lime" },
  { city: "Toronto", lat: 43.65, lon: -79.38, accent: "soft-lime" },
] as const;

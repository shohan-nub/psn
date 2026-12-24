export interface FooterLinkItem {
  label: string;
  href?: string;
  external?: boolean;
}

export interface GlobeHub {
  city: string;
  lat: number;
  lon: number;
  accent?: "lime" | "soft-lime";
}

export const FOOTER_COPY = {
  brandDescription:
    "Creative films, branding and campaigns built to move brands forward.",
  exploreHeading: "Explore",
  servicesHeading: "Services",
  connectHeading: "Connect",
  getInTouchHeading: "Get in Touch",
  getInTouchPrompt: "Have a project in mind?",
  getInTouchCtaLabel: "Start a conversation",
  getInTouchCtaHref: "#contact",
  copyright: "© 2026 PSN Studio. All rights reserved.",
} as const;

export const FOOTER_EXPLORE_LINKS: readonly FooterLinkItem[] = [
  { label: "Selected Work", href: "#work" },
  { label: "About", href: "#capabilities" },
  { label: "Services", href: "#services" },
  { label: "Contact", href: "#contact" },
] as const;

export const FOOTER_SERVICE_LINKS: readonly FooterLinkItem[] = [
  { label: "Brand Films", href: "#work" },
  { label: "Product Commercials", href: "#work" },
  { label: "Social Media Campaigns", href: "#work" },
  { label: "Creative Direction", href: "#work" },
  { label: "Brand Identity", href: "#services" },
] as const;

/**
 * Editable Connect destinations.
 * Provide live URLs via environment variables (or replace `undefined` directly
 * here) when accounts are ready — no fake addresses, phone numbers, or social
 * handles are invented.
 */
export const FOOTER_CONNECT_LINKS: readonly FooterLinkItem[] = [
  {
    label: "Email",
    href: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim()
      ? `mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL.trim()}`
      : undefined,
  },
  {
    label: "WhatsApp",
    href: process.env.NEXT_PUBLIC_WHATSAPP_URL?.trim() || undefined,
    external: true,
  },
  {
    label: "Instagram",
    href: process.env.NEXT_PUBLIC_INSTAGRAM_URL?.trim() || undefined,
    external: true,
  },
  {
    label: "LinkedIn",
    href: process.env.NEXT_PUBLIC_LINKEDIN_URL?.trim() || undefined,
    external: true,
  },
  {
    label: "Facebook",
    href: process.env.NEXT_PUBLIC_FACEBOOK_URL?.trim() || undefined,
    external: true,
  },
] as const;

/**
 * Geographic coordinates for subtle great-circle creative-network arcs on the
 * footer 3D globe (city coordinates only — zero invented people or clients).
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

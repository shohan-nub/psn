/**
 * Configuration for PSN Studio's minimal Contact Feature Card section.
 *
 * Replace `CONTACT_PROFILE.hasCustomImage` (after placing your image at
 * `public/images/contact-profile.jpg`) and set `CONTACT_CTA.href` to your live
 * inquiry destination (e.g. `mailto:...`, WhatsApp link, or booking URL).
 */

export const CONTACT_PROFILE = {
  /** Drop your portrait/studio image at `public/images/contact-profile.jpg`. */
  imageSrc: "/images/contact-profile.jpg",
  /** Flip to `true` once `public/images/contact-profile.jpg` is in place. */
  hasCustomImage: false,
  imageAlt: "PSN Studio visual showcase",
  monogram: "PSN",
} as const;

export const CONTACT_CONTENT = {
  eyebrow: "LET'S CONNECT · PSN STUDIO",
  headingLead: "More Than Just",
  headingItalic: "Creative",
  headingTail: "Campaigns.",
  description:
    "From creative direction to cinematic campaigns, we bring ideas to life through thoughtful storytelling and visual experiences.",
  supportingLine: "Have a project in mind? Let's make it happen.",
} as const;

export const CONTACT_CTA = {
  label: "Let's Talk — Start a Project",
  /**
   * Connects to your inquiry destination when `NEXT_PUBLIC_CONTACT_URL` is set
   * (e.g. `mailto:...`, WhatsApp, or booking link); defaults cleanly to `#contact`
   * without inventing placeholder addresses or phone numbers.
   */
  href: process.env.NEXT_PUBLIC_CONTACT_URL?.trim() || "#contact",
} as const;

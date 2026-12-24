/**
 * Clearly marked placeholder testimonial entries structured for easy replacement
 * with verified client reviews or CMS / Admin Panel payloads.
 *
 * IMPORTANT: No client names, companies, or quotes below represent real clients.
 * Replace each placeholder entry with approved client feedback before launch.
 */

export interface StudioTestimonial {
  id: string;
  /** Clearly marked placeholder reviewer label — replace with real client name. */
  name: string;
  /** Optional role, company, or project designation — replace with real metadata. */
  designation: string;
  /** Short editorial review quote — replace with verified client copy. */
  quote: string;
  /** Project discipline tag for quick editorial context. */
  discipline: "Brand Film" | "Commercial" | "Paid Social" | "Creative Direction";
  /** Out of 5 (Motion Brew AvatarTestimonial / TestimonialStack anatomy). */
  rating: number;
  /** Subtle width rhythm across a lane while preserving identical row heights. */
  widthVariant: "standard" | "wide";
  /** Short 2-character monogram displayed in the avatar badge when no photo is provided. */
  monogram: string;
  /** Explicit flag indicating placeholder copy awaiting verified client content. */
  isPlaceholder: true;
}

export const testimonialRows: readonly [
  readonly StudioTestimonial[],
  readonly StudioTestimonial[],
  readonly StudioTestimonial[],
] = [
  // Row 1 — Moves Right → Left
  [
    {
      id: "review-r1-01",
      name: "Client Name [Placeholder 01]",
      designation: "Role / Company · Brand Film Placeholder",
      quote:
        "Placeholder client review — replace with a verified quote highlighting story direction, pacing, and launch film craft.",
      discipline: "Brand Film",
      rating: 5,
      widthVariant: "wide",
      monogram: "01",
      isPlaceholder: true,
    },
    {
      id: "review-r1-02",
      name: "Client Name [Placeholder 02]",
      designation: "Role / Company · Commercial Placeholder",
      quote:
        "Placeholder testimonial copy — insert real client feedback on lighting precision, studio production discipline, and delivery.",
      discipline: "Commercial",
      rating: 5,
      widthVariant: "standard",
      monogram: "02",
      isPlaceholder: true,
    },
    {
      id: "review-r1-03",
      name: "Client Name [Placeholder 03]",
      designation: "Role / Company · Paid Social Placeholder",
      quote:
        "Placeholder partner note — swap in verified commentary describing campaign hook retention and measurable creative lift.",
      discipline: "Paid Social",
      rating: 5,
      widthVariant: "wide",
      monogram: "03",
      isPlaceholder: true,
    },
    {
      id: "review-r1-04",
      name: "Client Name [Placeholder 04]",
      designation: "Role / Company · Direction Placeholder",
      quote:
        "Placeholder studio review — replace with authentic client reflections on visual systems, color grading, and art direction.",
      discipline: "Creative Direction",
      rating: 5,
      widthVariant: "standard",
      monogram: "04",
      isPlaceholder: true,
    },
    {
      id: "review-r1-05",
      name: "Client Name [Placeholder 05]",
      designation: "Role / Company · Brand Film Placeholder",
      quote:
        "Placeholder review entry — add verified client words covering pre-production clarity, set execution, and final cut polish.",
      discipline: "Brand Film",
      rating: 5,
      widthVariant: "standard",
      monogram: "05",
      isPlaceholder: true,
    },
    {
      id: "review-r1-06",
      name: "Client Name [Placeholder 06]",
      designation: "Role / Company · Commercial Placeholder",
      quote:
        "Placeholder feedback slot — replace with a real partner quote on product cinematography and seamless post-production.",
      discipline: "Commercial",
      rating: 5,
      widthVariant: "wide",
      monogram: "06",
      isPlaceholder: true,
    },
  ],

  // Row 2 — Moves Left → Right
  [
    {
      id: "review-r2-01",
      name: "Client Name [Placeholder 07]",
      designation: "Role / Company · Direction Placeholder",
      quote:
        "Placeholder testimonial slot — replace with real client feedback on translating brand positioning into cohesive campaign films.",
      discipline: "Creative Direction",
      rating: 5,
      widthVariant: "standard",
      monogram: "07",
      isPlaceholder: true,
    },
    {
      id: "review-r2-02",
      name: "Client Name [Placeholder 08]",
      designation: "Role / Company · Paid Social Placeholder",
      quote:
        "Placeholder partner review — substitute verified client commentary on agile creative iterations and multi-format deliverables.",
      discipline: "Paid Social",
      rating: 5,
      widthVariant: "wide",
      monogram: "08",
      isPlaceholder: true,
    },
    {
      id: "review-r2-03",
      name: "Client Name [Placeholder 09]",
      designation: "Role / Company · Brand Film Placeholder",
      quote:
        "Placeholder client note — insert approved feedback about editorial storytelling, sound design, and founder film direction.",
      discipline: "Brand Film",
      rating: 5,
      widthVariant: "standard",
      monogram: "09",
      isPlaceholder: true,
    },
    {
      id: "review-r2-04",
      name: "Client Name [Placeholder 10]",
      designation: "Role / Company · Commercial Placeholder",
      quote:
        "Placeholder review card — replace with an authentic partner endorsement highlighting tactile product shots and on-time handoff.",
      discipline: "Commercial",
      rating: 5,
      widthVariant: "wide",
      monogram: "10",
      isPlaceholder: true,
    },
    {
      id: "review-r2-05",
      name: "Client Name [Placeholder 11]",
      designation: "Role / Company · Direction Placeholder",
      quote:
        "Placeholder studio note — swap in verified client words on look-development, set styling, and cohesive campaign identity.",
      discipline: "Creative Direction",
      rating: 5,
      widthVariant: "standard",
      monogram: "11",
      isPlaceholder: true,
    },
    {
      id: "review-r2-06",
      name: "Client Name [Placeholder 12]",
      designation: "Role / Company · Paid Social Placeholder",
      quote:
        "Placeholder client review — replace with real partner feedback covering creative testing velocity and launch performance.",
      discipline: "Paid Social",
      rating: 5,
      widthVariant: "wide",
      monogram: "12",
      isPlaceholder: true,
    },
  ],

  // Row 3 — Moves Right → Left
  [
    {
      id: "review-r3-01",
      name: "Client Name [Placeholder 13]",
      designation: "Role / Company · Commercial Placeholder",
      quote:
        "Placeholder review text — replace with a verified client quote on commercial production value and calm on-set leadership.",
      discipline: "Commercial",
      rating: 5,
      widthVariant: "wide",
      monogram: "13",
      isPlaceholder: true,
    },
    {
      id: "review-r3-02",
      name: "Client Name [Placeholder 14]",
      designation: "Role / Company · Brand Film Placeholder",
      quote:
        "Placeholder client quote — swap in real partner words describing how the launch film elevated brand perception.",
      discipline: "Brand Film",
      rating: 5,
      widthVariant: "standard",
      monogram: "14",
      isPlaceholder: true,
    },
    {
      id: "review-r3-03",
      name: "Client Name [Placeholder 15]",
      designation: "Role / Company · Direction Placeholder",
      quote:
        "Placeholder partner review — replace with verified feedback on visual restraint, typographic craft, and campaign alignment.",
      discipline: "Creative Direction",
      rating: 5,
      widthVariant: "standard",
      monogram: "15",
      isPlaceholder: true,
    },
    {
      id: "review-r3-04",
      name: "Client Name [Placeholder 16]",
      designation: "Role / Company · Paid Social Placeholder",
      quote:
        "Placeholder testimonial entry — insert approved client commentary on scroll-stopping cutdowns built from cinema footage.",
      discipline: "Paid Social",
      rating: 5,
      widthVariant: "wide",
      monogram: "16",
      isPlaceholder: true,
    },
    {
      id: "review-r3-05",
      name: "Client Name [Placeholder 17]",
      designation: "Role / Company · Brand Film Placeholder",
      quote:
        "Placeholder client feedback — add a real quote reflecting collaborative scripting, clear milestones, and final color finish.",
      discipline: "Brand Film",
      rating: 5,
      widthVariant: "standard",
      monogram: "17",
      isPlaceholder: true,
    },
    {
      id: "review-r3-06",
      name: "Client Name [Placeholder 18]",
      designation: "Role / Company · Commercial Placeholder",
      quote:
        "Placeholder studio review — replace with verified partner reflections on macro product visuals and seamless asset delivery.",
      discipline: "Commercial",
      rating: 5,
      widthVariant: "wide",
      monogram: "18",
      isPlaceholder: true,
    },
  ],
] as const;

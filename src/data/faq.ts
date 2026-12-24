export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_SECTION_COPY = {
  eyebrow: "PSN STUDIO · FAQ",
  heading: "Frequently Asked Questions",
} as const;

/**
 * Editable FAQ entries for PSN Studio.
 * Update questions or answers here without touching layout or accordion logic.
 */
export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "faq-01",
    question: "What does PSN Studio specialize in?",
    answer:
      "PSN Studio focuses on creative video marketing, brand films, product commercials, social media campaigns, creative direction and visual branding.",
  },
  {
    id: "faq-02",
    question: "Do you handle both creative strategy and production?",
    answer:
      "Yes. We work across creative planning, concept development, visual direction and production, depending on your project requirements.",
  },
  {
    id: "faq-03",
    question: "What types of video content do you create?",
    answer:
      "We create brand films, product advertisements, promotional videos and social media campaign content.",
  },
  {
    id: "faq-04",
    question: "Can you create a campaign specifically for my brand?",
    answer:
      "Absolutely. We shape creative concepts and campaigns around your brand identity, audience and objectives.",
  },
  {
    id: "faq-05",
    question: "What do I need to start a project?",
    answer:
      "A basic idea of your business, project goals, preferred deliverables and estimated budget are a great starting point.",
  },
  {
    id: "faq-06",
    question: "How do I get started with PSN Studio?",
    answer:
      "Contact us through the project inquiry section. Tell us about your vision, and we can discuss the next steps together.",
  },
] as const;

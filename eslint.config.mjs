import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Vendored third-party Motion Brew registry components rely on ref-driven
  // RAF loops, GSAP contextSafe handlers, and embedded lucide-animated icons.
  {
    files: [
      "src/components/aura-card.tsx",
      "src/components/pixel-feature-card.tsx",
      "src/components/prism-flow.tsx",
      "src/components/recap-card.tsx",
      "src/components/spatial-gallery.tsx",
      "src/components/testimonial-stack.tsx",
    ],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

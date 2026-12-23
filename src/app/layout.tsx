import type { Metadata, Viewport } from "next";
import { Playfair_Display, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const playfairDisplay = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  style: ["italic"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "PSN Studio — Video Ads & Campaigns That Bring Brands Closer",
  description:
    "PSN Studio is a premium video advertising and digital marketing studio crafting cinematic ads and campaigns that bring brands closer to their audience.",
};

export const viewport: Viewport = {
  themeColor: "#030903",
};

/**
 * Runs before first paint: flags the document so GSAP-revealed elements start
 * hidden (no flash of un-animated content). Skipped for reduced-motion users,
 * and if JS is disabled everything simply renders visible.
 */
const motionFlagScript = `try{if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('js-motion')}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${playfairDisplay.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: motionFlagScript }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

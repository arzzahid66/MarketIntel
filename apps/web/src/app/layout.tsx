import type { Metadata } from "next";
import { IBM_Plex_Mono, Public_Sans } from "next/font/google";
import { cookies } from "next/headers";

import { CookieConsent } from "@/components/shell/CookieConsent";
import { Footer } from "@/components/shell/Footer";
import { Nav } from "@/components/shell/Nav";
import { apiFetchOrNull } from "@/lib/api";
import { getSession } from "@/lib/session";
import { THEME_COOKIE, themeAttribute } from "@/lib/theme";
import type { HealthResponse } from "@/lib/types";

import "./globals.css";

/**
 * Two families, that is the budget (section 6 rule 3): one grotesque for UI
 * text, one mono for figures.
 */
const publicSans = Public_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-public-sans",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-plex-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://marketintel-web-xi.vercel.app"),
  title: {
    default: "MarketIntel — market intelligence dashboard",
    template: "%s · MarketIntel",
  },
  description:
    "Big 7 ticker dashboard with directional signals, a categorised news and social feed, and an AI analyst.",
  keywords: [
    "market intelligence",
    "Big 7 stocks",
    "stock signals",
    "market dashboard",
    "AI analyst",
    "earnings calendar",
    "sector heatmap",
  ],
  applicationName: "MarketIntel",
  openGraph: {
    type: "website",
    siteName: "MarketIntel",
    title: "MarketIntel — market intelligence dashboard",
    description:
      "Big 7 ticker dashboard with explainable directional signals, a categorised news feed, and an AI analyst with citations.",
    url: "https://marketintel-web-xi.vercel.app",
  },
  twitter: {
    card: "summary",
    title: "MarketIntel — market intelligence dashboard",
    description:
      "Big 7 ticker dashboard with explainable directional signals, a categorised news feed, and an AI analyst.",
  },
  robots: { index: true, follow: true },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "MarketIntel",
  url: "https://marketintel-web-xi.vercel.app",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web",
  description:
    "Big 7 ticker dashboard with directional signals, a categorised news and social feed, and an AI analyst.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The shell renders even when the API is unreachable; each surface shows its
  // own degraded state instead of the whole page erroring.
  const [session, health, jar] = await Promise.all([
    getSession().catch(() => null),
    apiFetchOrNull<HealthResponse>("/health"),
    cookies(),
  ]);

  // Resolved here, on the server, so the first paint is already the right
  // theme. No blocking script in <head>, no flash of the wrong palette.
  const theme = themeAttribute(jar.get(THEME_COOKIE)?.value);

  return (
    <html
      lang="en"
      {...(theme ? { "data-theme": theme } : {})}
      className={`${publicSans.variable} ${plexMono.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Nav session={session} theme={theme ?? "system"} />
        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
        >
          {children}
        </main>
        <Footer apiVersion={health?.version} />
        <CookieConsent />
      </body>
    </html>
  );
}

import type { Metadata } from "next";

import { Panel } from "@/components/ui/Panel";

export const metadata: Metadata = { title: "Terms of Service" };

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: "1. The service",
    body: [
      "MarketIntel is a subscription market-intelligence platform. It provides a Big 7 dashboard with directional signals, a categorised news and social feed, extended market views (sector heatmap and earnings calendar), an AI analyst, and community chatrooms.",
      "Access depends on your plan. Plan capabilities and limits are defined by the plan catalogue shown on the Pricing page and may change with notice.",
    ],
  },
  {
    title: "2. Not financial advice",
    body: [
      "MarketIntel is informational only and does not provide financial, investment, tax, or legal advice. Signals are deterministic calculations from public market data; they are not recommendations to buy, sell, or hold any security.",
      "You are responsible for your own investment decisions. Past or modelled performance does not guarantee future results. Consider speaking to a licensed financial adviser before acting.",
    ],
  },
  {
    title: "3. Accounts",
    body: [
      "You must provide accurate account information and keep your credentials confidential. You are responsible for activity under your account. You must be legally able to enter into this agreement in your jurisdiction.",
      "We may suspend or close accounts that misuse the service, attempt to bypass plan limits, scrape data in breach of these terms, or post unlawful or abusive content in chatrooms.",
    ],
  },
  {
    title: "4. Subscriptions and billing",
    body: [
      "Paid plans, when checkout is enabled, are billed in advance on a recurring basis until cancelled. You can cancel at any time; access continues until the end of the current billing period unless stated otherwise at checkout.",
      "Prices are shown on the Pricing page. Taxes may apply. If a payment fails, paid features may be paused until payment succeeds.",
    ],
  },
  {
    title: "5. Data sources and availability",
    body: [
      "Market data is sourced from third-party providers including Finnhub, Yahoo Finance, and Twelve Data. Data may be delayed, incomplete, or contain errors, and providers may change or discontinue endpoints.",
      "We work to keep the service available and accurate but do not guarantee uninterrupted access or error-free data.",
    ],
  },
  {
    title: "6. Acceptable use",
    body: [
      "Do not misuse the service: no unlawful activity, no automated scraping that degrades the service, no redistribution of paid data feeds, no impersonation, and no spam or market-manipulation content in community areas.",
    ],
  },
  {
    title: "7. Intellectual property",
    body: [
      "The platform, its design, and its original content belong to MarketIntel or its licensors. Third-party data and trademarks belong to their owners. Your account gives you a personal, non-transferable right to use the service under your plan.",
    ],
  },
  {
    title: "8. Liability",
    body: [
      "To the maximum extent permitted by law, MarketIntel is not liable for investment losses or indirect, incidental, or consequential damages arising from use of the service or reliance on its data or signals.",
      "Nothing in these terms limits liability that cannot be limited under applicable law.",
    ],
  },
  {
    title: "9. Changes and contact",
    body: [
      "We may update these terms and will post the revised version on this page with a new last-updated date. Continued use after changes take effect means you accept the updated terms.",
      "Questions about these terms: please contact us via the support channel listed on the website.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Terms of Service</h1>
        <p className="mt-1 text-small text-muted">Last updated: November 2026</p>
      </div>
      {SECTIONS.map((section) => (
        <Panel key={section.title} title={section.title} className="p-0">
          <div className="flex flex-col gap-2 px-4 py-3">
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="text-small text-muted">
                {paragraph}
              </p>
            ))}
          </div>
        </Panel>
      ))}
    </div>
  );
}

import type { Metadata } from "next";

import { Panel } from "@/components/ui/Panel";

export const metadata: Metadata = { title: "Privacy Policy" };

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: "1. Data we collect",
    body: [
      "Account data: your email address, optional display name, and a password hash (passwords are hashed with bcrypt and never stored in clear).",
      "Usage data: plan entitlements, watchlist / custom ticker choices, AI analyst messages and chat participation needed to operate those features, and basic technical logs for security and reliability.",
    ],
  },
  {
    title: "2. How we use it",
    body: [
      "To provide and secure the service, enforce plan limits, respond to support requests, and improve reliability. We do not sell personal data, and we do not use your account data to make investment decisions for you.",
    ],
  },
  {
    title: "3. Cookies",
    body: [
      "We use essential cookies to keep you signed in and to remember your theme preference. The cookie-consent banner on this site records your Accept / Decline choice in your browser. Declining does not remove cookies that are strictly necessary for sign-in and security.",
    ],
  },
  {
    title: "4. Providers and processors",
    body: [
      "We use infrastructure and data providers to run the service, including Vercel (hosting), Neon (database), Upstash (cache), Finnhub, Yahoo Finance, and Twelve Data (market data), and, where configured, an LLM provider for news scoring and the AI analyst.",
      "Market-data providers receive ticker symbols and request metadata, not your password. LLM providers receive the questions and article context needed to answer, where that feature is enabled.",
    ],
  },
  {
    title: "5. Retention and security",
    body: [
      "We keep account data while your account is active and delete or anonymise it when it is no longer needed, subject to legal obligations. Access is controlled, credentials are hashed, and provider keys are kept server-side - never in the browser.",
    ],
  },
  {
    title: "6. Your rights",
    body: [
      "Depending on your jurisdiction, you may have rights to access, correct, export, or delete your personal data, and to object to certain processing. To exercise a right, contact us via the support channel listed on the website and we will respond within the timeframe required by applicable law.",
    ],
  },
  {
    title: "7. Changes and contact",
    body: [
      "We may update this policy and will post the revised version on this page with a new last-updated date.",
      "Questions about privacy: please contact us via the support channel listed on the website.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Privacy Policy</h1>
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

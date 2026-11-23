/**
 * The pricing page renders from GET /plans, so pricing and limits change with a
 * database row rather than a deploy. Nothing on this page is hardcoded except
 * the human labels for each feature key.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { Alert } from "@/components/ui/Alert";
import { Panel } from "@/components/ui/Panel";
import { apiFetchOrNull } from "@/lib/api";
import { formatInterval, formatLimit, formatMonthlyPrice } from "@/lib/format";
import { getSession } from "@/lib/session";
import { FEATURE } from "@/lib/types";
import type { FeatureValue, Plan } from "@/lib/types";

export const metadata: Metadata = { title: "Pricing" };

/** Row order and wording for the matrix. Values always come from the API. */
const ROWS: Array<{ key: string; label: string }> = [
  { key: FEATURE.BIG7_DASHBOARD, label: "Big 7 dashboard" },
  { key: FEATURE.NEWS_FEED_ALL_CATEGORIES, label: "News / social feed (all categories)" },
  { key: FEATURE.CUSTOM_TICKER_LIMIT, label: "Custom tickers on dashboard" },
  { key: FEATURE.EXTENDED_MARKETS_ACCESS, label: "Sector heatmap + earnings calendar" },
  { key: FEATURE.AI_MESSAGES_PER_DAY, label: "AI analyst messages" },
  { key: FEATURE.CHAT_CAN_POST, label: "Chatrooms" },
  { key: FEATURE.REFRESH_INTERVAL_SECONDS, label: "Data refresh interval" },
];

function renderValue(key: string, value: FeatureValue | undefined): string {
  if (value === undefined) return "—";

  switch (key) {
    case FEATURE.REFRESH_INTERVAL_SECONDS:
      return formatInterval(Number(value));
    case FEATURE.CUSTOM_TICKER_LIMIT:
      return formatLimit(Number(value));
    case FEATURE.AI_MESSAGES_PER_DAY:
      return Number(value) === -1 ? "Fair use" : `${value} / day`;
    case FEATURE.EXTENDED_MARKETS_ACCESS:
      return value === "full" ? "Full" : "Delayed / partial";
    case FEATURE.CHAT_CAN_POST:
      return value ? "Read + post" : "Read-only";
    default:
      if (typeof value === "boolean") return value ? "Yes" : "—";
      return String(value);
  }
}

export default async function PricingPage() {
  const [plans, session] = await Promise.all([
    apiFetchOrNull<Plan[]>("/plans"),
    getSession().catch(() => null),
  ]);

  if (!plans) {
    return (
      <Alert tone="error">
        Plans are unavailable right now. This page reads them from the API, so it will
        recover as soon as the service does.
      </Alert>
    );
  }

  const featureMaps = plans.map(
    (plan) =>
      new Map<string, FeatureValue>(plan.features.map((feature) => [feature.feature_key, feature.value])),
  );

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Plans</h1>
        <p className="mt-1 text-small text-muted">
          Start free with the live Big 7 dashboard. Upgrade for custom tickers, full
          extended markets, more AI analyst messages, and faster refresh. Paid checkout
          is completed after account creation.
        </p>
      </div>

      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-body">
            <thead>
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-small font-medium text-muted">
                  Capability
                </th>
                {plans.map((plan) => (
                  <th key={plan.code} scope="col" className="px-4 py-3 text-left">
                    <span className="block font-semibold">{plan.name}</span>
                    <span className="block font-mono text-small text-muted">
                      {formatMonthlyPrice(plan.price_cents_monthly, plan.currency)}
                      {plan.price_cents_monthly > 0 ? " / mo" : ""}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.key} className="border-t border-line">
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-muted">
                    {row.label}
                  </th>
                  {featureMaps.map((features, index) => (
                    <td key={plans[index]?.code ?? index} className="px-4 py-2.5 font-mono">
                      {renderValue(row.key, features.get(row.key))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-4 py-3 text-small text-muted">
          Pro is fair-use rather than metered: no daily cap, but a documented hourly
          limit that keeps costs honest.
        </p>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-3">
        {plans.map((plan) => (
          <Panel key={plan.code} title={plan.name} className="p-0">
            <div className="flex flex-col gap-3 px-4 py-4">
              <p className="font-mono text-lg font-semibold">
                {formatMonthlyPrice(plan.price_cents_monthly, plan.currency)}
                {plan.price_cents_monthly > 0 ? " / mo" : ""}
              </p>
              <p className="text-small text-muted">
                {plan.price_cents_monthly === 0
                  ? "Live dashboard, full news feed, and a first look at extended markets."
                  : "Everything in the lower plan, plus higher limits and faster refresh as shown in the table above."}
              </p>
              <Link
                href={plan.price_cents_monthly === 0 ? "/signup" : `/signup?plan=${plan.code}`}
                className="inline-flex h-8 items-center justify-center rounded-[var(--radius-ui)] border border-action bg-action px-3 text-small font-medium text-white no-underline hover:opacity-90 hover:no-underline"
              >
                {session ? "Manage in your account" : plan.price_cents_monthly === 0 ? "Start free" : `Choose ${plan.name}`}
              </Link>
            </div>
          </Panel>
        ))}
      </div>

      <Panel title="Frequently asked questions" className="p-0">
        <div className="flex flex-col px-4 py-2">
          {[
            ["How does billing work?", "Paid plans are billed monthly in advance once checkout is completed after signup. Prices and limits come from the live plan catalogue above, so what you see is what your account receives."],
            ["Can I cancel anytime?", "Yes. Cancel from your account and paid access continues until the end of the current billing period. The Free plan remains available afterwards."],
            ["Where does the market data come from?", "Quotes and profiles come from Finnhub, daily bars from Yahoo Finance (free) or Twelve Data when configured, and news from Finnhub company news. Data may be delayed on free tiers."],
            ["Is this financial advice?", "No. MarketIntel is informational only. Signals are deterministic calculations from public data and are not recommendations to buy or sell any security."],
            ["Why do refresh rates differ by plan?", "Faster refresh costs more provider capacity. Free refreshes every 5 minutes, while paid plans refresh more frequently as shown in the table."],
          ].map(([q, a]) => (
            <details key={q} className="border-b border-line py-3 last:border-b-0">
              <summary className="cursor-pointer font-medium">{q}</summary>
              <p className="mt-1 text-small text-muted">{a}</p>
            </details>
          ))}
        </div>
      </Panel>

      {!session && (
        <p className="text-small text-muted">
          <Link href="/signup">Create a free account</Link> to see your resolved access.
        </p>
      )}
    </div>
  );
}

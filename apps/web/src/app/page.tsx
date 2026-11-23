/**
 * The homepage.
 *
 * Section 6: the logged-out hero *is* the live dashboard. No marketing headline
 * above real data - show the product working. The table renders on the server
 * from cache and database (never waiting on a data provider), then the client
 * component keeps it live.
 */

import Link from "next/link";

import { LiveDashboard } from "@/components/dashboard/LiveDashboard";
import { TickerTable } from "@/components/dashboard/TickerTable";
import { FeedPanel } from "@/components/feed/FeedPanel";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { Panel } from "@/components/ui/Panel";
import { apiFetchOrNull } from "@/lib/api";
import { getAccessToken, getSession } from "@/lib/session";
import type { Dashboard, Feed } from "@/lib/types";

export default async function HomePage() {
  const token = await getAccessToken();
  const auth = token ? { accessToken: token } : {};
  // Fetched together: the feed is free for everyone, so it never waits on the
  // session, and a failing feed must not take the dashboard down with it.
  const [dashboard, feed, session] = await Promise.all([
    apiFetchOrNull<Dashboard>("/market/dashboard", auth),
    apiFetchOrNull<Feed>("/feed?limit=25", auth),
    getSession().catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-8">
      {dashboard ? (
        <LiveDashboard initial={dashboard} />
      ) : (
        <div className="flex flex-col gap-4">
          <h1 className="text-xl font-semibold tracking-tight">Big 7</h1>
          <Alert tone="error">
            Market data is unavailable right now. This is a problem on our side, not a market
            move — the page will recover as soon as the service does.
          </Alert>
          <Panel>
            <div className="px-4 pt-4">
              <TickerTable rows={[]} loading />
            </div>
          </Panel>
        </div>
      )}

      <section className="flex flex-col gap-4" aria-labelledby="how-signal-works">
        <Panel title="How the signal works" className="p-0">
          <div className="flex flex-col gap-3 px-4 py-4">
            <p className="text-small text-muted">
              Every signal is deterministic — the same data always produces the same score,
              and no language model decides “bullish”. The score is bounded between −100 and
              +100 and needs at least 65 daily bars; with less history we show “No signal
              yet” rather than guessing.
            </p>
            <ul className="grid gap-2 text-small sm:grid-cols-2">
              <li>Price vs 50-day average — 30%</li>
              <li>RSI (14) — 20%</li>
              <li>5-day return — 20%</li>
              <li>Volume vs 20-day average — 15%</li>
              <li>News sentiment (7 days) — 15%</li>
            </ul>
            <p className="text-small text-muted">
              Hover any signal on the dashboard to see its full breakdown. Data sources:
              Finnhub for quotes, profiles and news; Yahoo Finance (free) or Twelve Data for
              daily bars.
            </p>
          </div>
        </Panel>

        <div className="grid gap-4 sm:grid-cols-3">
          <Panel title="Live Big 7 dashboard">
            <p className="px-4 py-3 text-small text-muted">
              Live prices, sparklines and explainable signals for the seven companies that
              move the market, refreshed on your plan interval.
            </p>
          </Panel>
          <Panel title="News & AI analyst">
            <p className="px-4 py-3 text-small text-muted">
              A deduplicated, categorised feed with per-ticker sentiment — and an AI analyst
              that answers from that feed with a citation on every claim.
            </p>
          </Panel>
          <Panel title="Extended markets">
            <p className="px-4 py-3 text-small text-muted">
              A sector heatmap across 48 companies and an earnings calendar. Free shows
              sector totals and a 7-day calendar; Plus and Pro unlock the full view.
            </p>
          </Panel>
        </div>

        {!session && (
          <Panel className="p-0">
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">Start with the free plan</p>
                <p className="text-small text-muted">
                  Full Big 7 dashboard and news feed, no card required.
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href="/signup"
                  className="inline-flex h-8 items-center rounded-[var(--radius-ui)] border border-action bg-action px-3 text-small font-medium text-white no-underline hover:opacity-90 hover:no-underline"
                >
                  Create free account
                </Link>
                <Link href="/pricing" className="inline-flex h-8 items-center px-3 text-small">
                  Compare plans
                </Link>
              </div>
            </div>
          </Panel>
        )}
      </section>

      {feed ? (
        <FeedPanel initial={feed} />
      ) : (
        <Panel title="News & social feed">
          <EmptyState
            title="The feed is unavailable right now"
            description="This is a problem on our side. Headlines will reappear as soon as the service recovers."
            action={
              !session && (
                <Link href="/pricing" className="text-small">
                  See what each plan includes
                </Link>
              )
            }
          />
        </Panel>
      )}
    </div>
  );
}

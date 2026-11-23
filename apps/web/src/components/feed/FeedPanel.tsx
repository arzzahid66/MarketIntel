"use client";

/**
 * The news & social feed.
 *
 * A list rather than a table: the rows are headlines of different lengths, not
 * comparable figures, and section 6 reserves tables for things the eye scans
 * down a column. Colour still means direction and nothing else - a category is
 * plain text, and only the sentiment chip is tinted.
 *
 * Every row shows its publisher and links to the original. That is rule 4
 * reaching the reader: an item we cannot attribute has no business being here.
 */

import { useCallback, useState } from "react";

import { formatExchangeTime } from "@/lib/market";
import type { Feed, FeedItem, FeedTicker } from "@/lib/types";

const ALL = "all";

function toneFor(sentiment: number | null): string {
  if (sentiment === null) return "border-line bg-bg text-muted";
  if (sentiment <= -0.15) return "border-bear/30 bg-bear-wash text-bear";
  if (sentiment >= 0.15) return "border-bull/30 bg-bull-wash text-bull";
  return "border-line bg-bg text-muted";
}

function TickerChip({ ticker }: { ticker: FeedTicker }) {
  const value = ticker.sentiment;
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-[var(--radius-ui)] border px-2 text-small font-medium ${toneFor(value)}`}
      title={ticker.rationale ?? undefined}
    >
      <span className="font-mono">{ticker.symbol}</span>
      {value !== null && (
        <span className="tnum opacity-70">
          {value > 0 ? "+" : ""}
          {value.toFixed(2)}
        </span>
      )}
    </span>
  );
}

function Row({ item }: { item: FeedItem }) {
  return (
    <article className="border-b border-line px-4 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-small text-muted">
        <span>{item.publisher}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={item.published_at}>{formatExchangeTime(item.published_at, false)}</time>
        {item.category && (
          <>
            <span aria-hidden="true">·</span>
            <span>{item.category.label}</span>
          </>
        )}
      </div>

      <h3 className="mt-1 text-body font-medium leading-snug">
        <a
          href={item.source_url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="text-ink hover:text-action"
        >
          {item.title}
        </a>
      </h3>

      {item.summary && (
        <p className="mt-1 text-small text-muted">
          {item.summary}
          {item.summary_is_ai && (
            // Said plainly: a summary the reader might quote should not be
            // mistaken for the publisher's own words.
            <span className="ml-1.5 opacity-70">(AI summary)</span>
          )}
        </p>
      )}

      {item.tickers.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.tickers.map((t) => (
            <TickerChip key={t.symbol} ticker={t} />
          ))}
        </div>
      )}
    </article>
  );
}

export function FeedPanel({ initial }: { initial: Feed }) {
  // Derived, not mirrored: `initial` is the server render and does not change
  // while the page is open, so copying it into state with an effect would add a
  // cascading render for nothing - which is what the react-hooks lint rule
  // objects to. A filtered fetch simply takes precedence until it is cleared.
  const [filtered, setFiltered] = useState<Feed | null>(null);
  const [active, setActive] = useState(ALL);
  const [loading, setLoading] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const feed = filtered ?? initial;

  const select = useCallback(
    async (key: string) => {
      setActive(key);
      setFilterError(null);
      if (key === ALL) {
        setFiltered(null);
        return;
      }
      setLoading(true);
      try {
        // A hung API must not leave the filter looking dead (the live-audit
        // failure): abort after 8s and fall back to filtering what we have.
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        let response: Response;
        try {
          response = await fetch(`/api/feed?category=${encodeURIComponent(key)}&limit=25`, {
            cache: "no-store",
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        if (!response.ok) throw new Error(`feed ${response.status}`);
        setFiltered((await response.json()) as Feed);
      } catch {
        // Client-side fallback: filter the server-rendered items by category
        // key so the button always has a visible, correct effect, and say
        // plainly that the live filter could not be reached.
        const items = initial.items.filter((item) => item.category?.key === key);
        setFiltered({ ...initial, items });
        setFilterError("Live filtering was unavailable, so this is filtered from the headlines already on the page.");
      } finally {
        setLoading(false);
      }
    },
    [initial],
  );

  // Tabs come from the *initial* (unfiltered) feed, never from a filtered
  // response - otherwise the tab list itself can change under the reader.
  const tabs = [{ key: ALL, label: "All" }, ...initial.categories];

  return (
    <section className="border border-line bg-surface rounded-[var(--radius-ui)]">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="text-lg font-semibold tracking-tight">News &amp; social feed</h2>
        <nav className="flex flex-wrap gap-1" aria-label="Filter by category">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => select(tab.key)}
              aria-pressed={active === tab.key}
              disabled={loading}
              className={`h-7 rounded-[var(--radius-ui)] border px-2 text-small transition-colors disabled:opacity-60 ${
                active === tab.key
                  ? "border-action bg-action font-medium text-white"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {(loading || filterError) && (
        <p aria-live="polite" className="border-b border-line px-4 py-2 text-small text-muted">
          {loading
            ? `Loading ${tabs.find((tab) => tab.key === active)?.label ?? "category"}…`
            : filterError}
        </p>
      )}
      <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>
        {feed.items.length === 0 ? (
          <p className="px-4 py-8 text-center text-small text-muted">
            {active === ALL
              ? "Nothing here yet. Headlines appear as they are published and scored."
              : "No headlines in this category yet. Try another category or All."}
          </p>
        ) : (
          feed.items.map((item) => <Row key={item.id} item={item} />)
        )}
      </div>
    </section>
  );
}

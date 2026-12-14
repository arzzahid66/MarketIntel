"""StockTwits symbol streams - the first social source. **Off by default.**

Measured 2026-12-14: `api.stocktwits.com/api/2/streams/symbol/{SYMBOL}.json`
returns 200 to curl but **403 with `cf-mitigated: challenge` to Python's
httpx**, whatever the User-Agent - Cloudflare is fingerprinting the TLS client,
not the headers. In other words StockTwits does not want unauthenticated server
clients, and making a server look like curl or a browser to get past that would
be evading their bot protection. We do not do that. `SOCIAL_SOURCE` therefore
defaults to `none`; turn this on only with authorised access (StockTwits'
partner API), adding its credential to the request here.

Reddit, the other free social source the plan names, refuses unauthenticated
reads too (403 on JSON, 429 on RSS) and its Data API terms require an agreement
for commercial use. So neither "free" social source is free for a paid product,
which is client question 2 in CLAUDE.md section 6 all over again.

Everything downstream of the source is built and tested, so turning one on is a
config change:

**Social posts are display-only.** They are stored in `feed_items` so the feed
can show them, but they are never sent to the LLM scorer, never embedded and
never counted in the signal's news term (see `SOCIAL_SOURCES` in
`services/feed.py`). Three reasons:

  * Cost. A busy ticker produces a full page of 30 messages every run. Scoring
    each one per company would multiply LLM spend by the chatter, not the news.
  * Rule 5. A deterministic, explainable signal must not move because someone
    typed "to the moon". The author's own Bullish/Bearish tag is shown, labelled
    as theirs, and goes nowhere else.
  * Queue starvation. Scoring drains newest first, so a stream of fresh posts
    would push real headlines out of every batch.

A quality floor drops the worst of the stream before it is stored: messages
that are only cashtags, blasts that tag many tickers at once (the shape of a
pump), and accounts with almost no followers.

Unauthenticated access is limited to 200 requests an hour per IP, so the source
has its own token bucket - it must never borrow Finnhub's budget, and Finnhub
must never be slowed by it.
"""

from __future__ import annotations

import re
from datetime import UTC, date, datetime
from typing import Any

import httpx

from app.services.rate_limit import TokenBucket
from app.sources.base import RawArticle, SourceError, SourceRateLimited

BASE_URL = "https://api.stocktwits.com/api/2"
USER_AGENT = "MarketIntel/0.1 (+https://marketintel-web-xi.vercel.app)"
PUBLISHER = "StockTwits"

#: A message must say something beyond its cashtags.
MIN_TEXT_CHARS = 25
#: Tagging this many tickers in one post is a blast, not a view on one company.
MAX_SYMBOLS = 3
#: Accounts below this are disproportionately throwaway and spam accounts.
MIN_FOLLOWERS = 25
#: Long posts are cut for the feed row; the link carries the reader to the rest.
MAX_TITLE_CHARS = 280

_CASHTAG = re.compile(r"\$[A-Za-z][A-Za-z.]{0,9}")
_WHITESPACE = re.compile(r"\s+")


class StockTwitsSource:
    name = "stocktwits"

    def __init__(
        self,
        bucket: TokenBucket,
        client: httpx.Client | None = None,
        timeout: float = 8.0,
    ) -> None:
        self._bucket = bucket
        self._client = client or httpx.Client(base_url=BASE_URL, timeout=timeout)
        self._headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}

    def fetch(self, symbol: str, since: date, until: date) -> list[RawArticle]:
        self._bucket.acquire()
        try:
            response = self._client.get(f"/streams/symbol/{symbol}.json", headers=self._headers)
        except httpx.HTTPError as exc:
            raise SourceError(self.name, f"network error: {type(exc).__name__}") from exc

        if response.status_code == 429:
            raise SourceRateLimited(self.name, "rate limited")
        if response.status_code == 404:
            raise SourceError(self.name, f"unknown symbol {symbol}")
        if response.status_code >= 400:
            raise SourceError(self.name, f"HTTP {response.status_code}")

        try:
            payload = response.json()
        except ValueError as exc:
            # A Cloudflare challenge page is HTML; it lands here, not in a crash.
            raise SourceError(self.name, "non-JSON response") from exc
        messages = payload.get("messages") if isinstance(payload, dict) else None
        if not isinstance(messages, list):
            raise SourceError(self.name, "response had no messages list")

        posts = [p for p in (_post(row) for row in messages) if p is not None]
        in_window = [p for p in posts if since <= p.published_at.date() <= until]
        return sorted(in_window, key=lambda p: p.published_at, reverse=True)


def _post(row: Any) -> RawArticle | None:
    """One StockTwits message, or None if it is not worth storing or citing."""
    if not isinstance(row, dict):
        return None
    message_id = row.get("id")
    raw_user = row.get("user")
    user: dict[str, Any] = raw_user if isinstance(raw_user, dict) else {}
    username = (user.get("username") or "").strip()
    body = _WHITESPACE.sub(" ", (row.get("body") or "")).strip()
    stamp = row.get("created_at")
    if not message_id or not username or not body or not stamp:
        return None

    if len(_CASHTAG.sub("", body).strip()) < MIN_TEXT_CHARS:
        return None
    symbols = row.get("symbols")
    if isinstance(symbols, list) and len(symbols) > MAX_SYMBOLS:
        return None
    followers = user.get("followers")
    if not isinstance(followers, int) or followers < MIN_FOLLOWERS:
        return None

    try:
        published_at = datetime.fromisoformat(str(stamp).replace("Z", "+00:00"))
    except ValueError:
        return None
    if published_at.tzinfo is None:
        published_at = published_at.replace(tzinfo=UTC)

    title = body if len(body) <= MAX_TITLE_CHARS else body[: MAX_TITLE_CHARS - 1] + "…"
    return RawArticle(
        title=title,
        summary=_declared_sentiment(row),
        url=f"https://stocktwits.com/{username}/message/{message_id}",
        publisher=f"{PUBLISHER} · @{username}",
        published_at=published_at,
    )


def _declared_sentiment(row: dict) -> str | None:
    """The author's own Bullish/Bearish tag, attributed to them, or None.

    Worded as the author's claim on purpose: the feed must not read as though
    MarketIntel judged the post bullish.
    """
    entities = row.get("entities")
    sentiment = entities.get("sentiment") if isinstance(entities, dict) else None
    basic = sentiment.get("basic") if isinstance(sentiment, dict) else None
    if basic in ("Bullish", "Bearish"):
        return f"The author tagged this post {basic}."
    return None

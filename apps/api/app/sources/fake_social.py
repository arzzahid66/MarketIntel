"""A deterministic social source for development and tests.

Stands in for StockTwits so the social path - ingest, the display-only rule, the
feed's Social tab - runs with no network call. Posts are stable per symbol and
day, so two runs produce the same rows.
"""

from __future__ import annotations

import hashlib
from datetime import UTC, date, datetime, time, timedelta

from app.sources.base import RawArticle

SOURCE = "simulated-social"

_POSTS: tuple[tuple[str, str | None], ...] = (
    ("${symbol} holding up well into the close, watching volume on the next leg", "Bullish"),
    ("Not convinced by the ${symbol} guidance, margins look stretched to me", "Bearish"),
    ("Anyone else reading the ${symbol} filing tonight? Long document this quarter", None),
)


class FakeSocialSource:
    name = SOURCE

    def fetch(self, symbol: str, since: date, until: date) -> list[RawArticle]:
        posts: list[RawArticle] = []
        for index, (template, tag) in enumerate(_POSTS):
            published = datetime.combine(until, time(15, 0), tzinfo=UTC) + timedelta(minutes=index)
            if published.date() < since:
                continue
            slug = hashlib.blake2b(f"{symbol}{until}{index}".encode(), digest_size=6).hexdigest()
            posts.append(
                RawArticle(
                    title=template.replace("{symbol}", symbol),
                    summary=f"The author tagged this post {tag}." if tag else None,
                    url=f"https://social.invalid/{symbol.lower()}/{slug}",
                    publisher="Simulated Social · @trader",
                    published_at=published,
                )
            )
        return sorted(posts, key=lambda p: p.published_at, reverse=True)

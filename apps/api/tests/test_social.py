"""Social posts: StockTwits parsing, and the display-only rule.

No test here touches the network. `httpx.MockTransport` stands in for
StockTwits, with payloads in the shape the live API returned on 2026-12-14.

The display-only rule is the important half. A social post is shown in the feed
and must reach nothing else: not the LLM scorer (cost, and queue starvation),
not the analyst's embeddings, and above all not the signal (rule 5).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.llm.fake import FakeLLM
from app.models.feed import FeedItem, FeedItemTicker
from app.services import feed as feed_service
from app.services import market_data as md
from app.services.rate_limit import TokenBucket
from app.sources.base import RawArticle, SourceError, SourceRateLimited
from app.sources.stocktwits import BASE_URL, StockTwitsSource

NOW = datetime(2026, 12, 14, 15, 0, tzinfo=UTC)


def message(
    message_id: int = 1,
    body: str = "$NVDA the 10-Q delay is the only thing anyone is talking about today",
    username: str = "trader_one",
    followers: int = 500,
    symbols: tuple[str, ...] = ("NVDA",),
    sentiment: str | None = None,
    minutes_ago: int = 5,
) -> dict:
    created = (NOW - timedelta(minutes=minutes_ago)).strftime("%Y-%m-%dT%H:%M:%SZ")
    return {
        "id": message_id,
        "body": body,
        "created_at": created,
        "user": {"username": username, "followers": followers},
        "symbols": [{"symbol": s} for s in symbols],
        "entities": {"sentiment": {"basic": sentiment} if sentiment else None},
    }


def source_returning(status: int = 200, payload: object = None, text: str | None = None):
    calls: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        if text is not None:
            return httpx.Response(status, text=text, headers={"content-type": "text/html"})
        return httpx.Response(status, json=payload)

    client = httpx.Client(base_url=BASE_URL, transport=httpx.MockTransport(handler))
    bucket = TokenBucket("test-stocktwits", per_minute=60_000, capacity=1_000, client=None)
    return StockTwitsSource(bucket, client=client), calls


def fetch(messages: list[dict]) -> list[RawArticle]:
    source, _ = source_returning(payload={"messages": messages})
    return source.fetch("NVDA", NOW.date() - timedelta(days=1), NOW.date())


# ---------------------------------------------------------------------------
# Parsing
# ---------------------------------------------------------------------------


class TestStockTwitsSource:
    def test_a_post_is_stored_with_a_citable_link_and_its_author(self) -> None:
        [post] = fetch([message(message_id=671544470, username="trader_one")])
        assert post.url == "https://stocktwits.com/trader_one/message/671544470"
        assert post.publisher == "StockTwits · @trader_one"
        assert post.published_at == NOW - timedelta(minutes=5)

    def test_the_authors_tag_is_attributed_to_the_author(self) -> None:
        """The feed must not read as though MarketIntel judged the post bullish."""
        [post] = fetch([message(sentiment="Bullish")])
        assert post.summary == "The author tagged this post Bullish."
        [untagged] = fetch([message(sentiment=None)])
        assert untagged.summary is None

    def test_a_post_that_is_only_cashtags_is_dropped(self) -> None:
        assert fetch([message(body="$NVDA $NVDA $AMD 🚀🚀")]) == []

    def test_a_blast_across_many_tickers_is_dropped(self) -> None:
        many = ("NVDA", "AMD", "TSLA", "AAPL", "META")
        assert fetch([message(symbols=many)]) == []

    def test_an_account_with_almost_no_followers_is_dropped(self) -> None:
        assert fetch([message(followers=2)]) == []

    def test_posts_outside_the_window_are_dropped(self) -> None:
        assert fetch([message(minutes_ago=60 * 24 * 5)]) == []

    def test_newest_first(self) -> None:
        posts = fetch(
            [
                message(message_id=1, minutes_ago=30),
                message(
                    message_id=2, minutes_ago=1, body="Second post, a fresher take on the filing"
                ),
            ]
        )
        assert [p.url.rsplit("/", 1)[-1] for p in posts] == ["2", "1"]

    def test_rate_limit_is_its_own_error(self) -> None:
        source, _ = source_returning(status=429, payload={})
        with pytest.raises(SourceRateLimited):
            source.fetch("NVDA", NOW.date(), NOW.date())

    def test_a_cloudflare_challenge_page_is_a_source_error_not_a_crash(self) -> None:
        source, _ = source_returning(status=200, text="<html>Just a moment...</html>")
        with pytest.raises(SourceError, match="non-JSON"):
            source.fetch("NVDA", NOW.date(), NOW.date())

    def test_it_sends_a_real_user_agent(self) -> None:
        source, calls = source_returning(payload={"messages": []})
        source.fetch("NVDA", NOW.date(), NOW.date())
        assert calls[0].headers["user-agent"].startswith("MarketIntel/")
        assert calls[0].url.path == "/api/2/streams/symbol/NVDA.json"


# ---------------------------------------------------------------------------
# Display-only
# ---------------------------------------------------------------------------


class ListSource:
    def __init__(self, name: str, articles: list[RawArticle]) -> None:
        self.name = name
        self.articles = articles

    def fetch(self, symbol: str, since, until) -> list[RawArticle]:
        return self.articles


def raw(title: str, url: str, minutes_ago: int = 0) -> RawArticle:
    return RawArticle(
        title=title,
        summary=None,
        url=url,
        publisher="Somebody",
        published_at=NOW - timedelta(minutes=minutes_ago),
    )


def social(*articles: RawArticle) -> ListSource:
    return ListSource("stocktwits", list(articles))


def news(*articles: RawArticle) -> ListSource:
    return ListSource("finnhub", list(articles))


POST = raw(
    "Company faces a fraud probe and a lawsuit, I am out", "https://stocktwits.com/a/message/1"
)


class TestDisplayOnly:
    def test_a_post_is_never_sent_to_the_scorer(self, db: Session) -> None:
        tickers = md.big7_tickers(db)[:1]
        feed_service.ingest_news(db, social(POST), tickers, NOW)

        result = feed_service.score_pending(db, FakeLLM(), NOW)

        assert result.scored == 0
        assert db.scalars(select(FeedItemTicker)).one().scored_at is None

    def test_a_post_never_reaches_the_signal(self, db: Session) -> None:
        """Rule 5. Even a scored-looking row from a social source is ignored."""
        tickers = md.big7_tickers(db)[:1]
        feed_service.ingest_news(db, social(POST), tickers, NOW)
        link = db.scalars(select(FeedItemTicker)).one()
        link.scored_at, link.sentiment, link.label, link.materiality = NOW, -1.0, "negative", "high"
        db.commit()

        assert feed_service.sentiment_for_tickers(db, [tickers[0].id], NOW) == {}

    def test_a_post_is_never_embedded_for_the_analyst(self, db: Session) -> None:
        tickers = md.big7_tickers(db)[:1]
        feed_service.ingest_news(db, social(POST), tickers, NOW)

        result = feed_service.embed_pending(db, FakeLLM(), NOW)

        assert result.scored == 0
        assert db.scalars(select(FeedItem)).one().embedding is None

    def test_posts_do_not_inflate_the_unscored_backlog(self, db: Session) -> None:
        """The soak watches `unscored`; posts would make it grow forever."""
        tickers = md.big7_tickers(db)[:1]
        feed_service.ingest_news(db, social(POST), tickers, NOW)

        stats = feed_service.feed_stats(db, NOW)

        assert stats["unscored"] == 0
        assert stats["social_items"] == 1

    def test_news_and_posts_are_separate_lists(self, db: Session) -> None:
        tickers = md.big7_tickers(db)[:1]
        feed_service.ingest_news(
            db, news(raw("Apple opens a store in Berlin", "https://e.com/a")), tickers, NOW
        )
        feed_service.ingest_news(db, social(POST), tickers, NOW)

        assert [i.title for i in feed_service.recent_items(db)] == ["Apple opens a store in Berlin"]
        assert [i.title for i in feed_service.recent_items(db, social=True)] == [POST.title]

    def test_a_headline_pasted_into_a_post_does_not_swallow_the_article(self, db: Session) -> None:
        """Dedup across kinds would merge the later article *into* the post:
        the article lost, and the story never scored."""
        tickers = md.big7_tickers(db)[:1]
        headline = "Nvidia files its delayed quarterly report with regulators"
        feed_service.ingest_news(
            db,
            social(raw(headline, "https://stocktwits.com/a/message/9", minutes_ago=10)),
            tickers,
            NOW,
        )
        feed_service.ingest_news(db, news(raw(headline, "https://e.com/10q")), tickers, NOW)

        [article] = feed_service.recent_items(db)
        assert article.source == "finnhub"
        assert feed_service.score_pending(db, FakeLLM(), NOW).scored == 1


class TestFeedApi:
    def test_the_default_feed_is_news_and_social_is_asked_for(self, client, db: Session) -> None:
        tickers = md.big7_tickers(db)[:1]
        when = datetime.now(UTC)
        feed_service.ingest_news(
            db,
            news(
                RawArticle("Apple opens a store in Berlin", None, "https://e.com/a", "Wire", when)
            ),
            tickers,
            when,
        )
        feed_service.ingest_news(
            db,
            social(RawArticle(POST.title, None, POST.url, "StockTwits · @a", when)),
            tickers,
            when,
        )

        default = client.get("/feed").json()["items"]
        posts = client.get("/feed", params={"kind": "social"}).json()["items"]

        assert [(i["title"], i["is_social"]) for i in default] == [
            ("Apple opens a store in Berlin", False)
        ]
        assert [(i["title"], i["is_social"]) for i in posts] == [(POST.title, True)]
        assert client.get("/feed", params={"kind": "tweets"}).status_code == 422

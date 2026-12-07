"""Yahoo Finance provider, tested against recorded-shape HTTP responses.

No test touches the network. ``httpx.MockTransport`` stands in for Yahoo,
mirroring test_providers.py.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import UTC, date, datetime

import httpx
import pytest

from app.providers.base import (
    ProviderAccessDenied,
    ProviderError,
    ProviderRateLimited,
    SymbolNotFound,
)
from app.providers.yahoo import BASE_URL as YAHOO_URL
from app.providers.yahoo import YahooFinanceProvider
from app.services.rate_limit import TokenBucket

Handler = Callable[[httpx.Request], httpx.Response]


def unlimited() -> TokenBucket:
    return TokenBucket("test-yahoo", per_minute=60_000, capacity=1_000, client=None)


def yahoo(handler: Handler) -> YahooFinanceProvider:
    client = httpx.Client(base_url=YAHOO_URL, transport=httpx.MockTransport(handler))
    return YahooFinanceProvider(unlimited(), client=client)


def chart_payload() -> dict:
    # Timestamps for 2026-09-11, 2026-09-12, 2026-09-13 (UTC midnights)
    return {
        "chart": {
            "result": [
                {
                    "meta": {
                        "regularMarketPrice": 232.0,
                        "chartPreviousClose": 230.25,
                        "regularMarketTime": 1789920000,
                    },
                    "timestamp": [1789084800, 1789171200, 1789257600],
                    "indicators": {
                        "quote": [
                            {
                                "open": [1.0, 2.0, 3.0],
                                "high": [1.5, 2.5, 3.5],
                                "low": [0.5, 1.5, 2.5],
                                "close": [1.2, 2.2, 3.2],
                                "volume": [100, 200, 300],
                            }
                        ]
                    },
                }
            ],
            "error": None,
        }
    }


def test_yahoo_bars_are_parsed_sorted_and_sourced() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=chart_payload())

    bars = yahoo(handler).get_daily_bars("AAPL", date(2026, 9, 11), date(2026, 9, 13))
    assert [b.close for b in bars] == [1.2, 2.2, 3.2]
    assert all(b.source == "yahoo" for b in bars)
    assert bars[0].volume == 100
    assert "Mozilla" not in (seen[0].headers.get("User-Agent") or "")
    assert seen[0].headers.get("User-Agent")


def test_yahoo_bars_filter_to_range() -> None:
    bars = yahoo(lambda r: httpx.Response(200, json=chart_payload())).get_daily_bars(
        "AAPL", date(2026, 9, 12), date(2026, 9, 12)
    )
    assert len(bars) == 1
    assert bars[0].close == 2.2


def test_yahoo_quote_uses_chart_meta() -> None:
    quote = yahoo(lambda r: httpx.Response(200, json=chart_payload())).get_quote("AAPL")
    assert quote.price == 232.0
    assert quote.previous_close == 230.25
    assert quote.change == pytest.approx(1.75)
    assert quote.provider_time == datetime.fromtimestamp(1789920000, UTC)
    assert quote.source == "yahoo"


def test_yahoo_empty_symbol() -> None:
    with pytest.raises(SymbolNotFound):
        yahoo(lambda r: httpx.Response(200, json=chart_payload())).get_daily_bars(
            "  ", date(2026, 9, 1), date(2026, 9, 11)
        )
    with pytest.raises(SymbolNotFound):
        yahoo(lambda r: httpx.Response(200, json=chart_payload())).get_quote("")


@pytest.mark.parametrize(
    ("status", "error"),
    [
        (429, ProviderRateLimited),
        (403, ProviderAccessDenied),
        (404, SymbolNotFound),
        (500, ProviderError),
    ],
)
def test_yahoo_http_errors_map(status: int, error: type[Exception]) -> None:
    provider = yahoo(lambda r: httpx.Response(status, json={}))
    with pytest.raises(error):
        provider.get_daily_bars("AAPL", date(2026, 9, 1), date(2026, 9, 11))


def test_yahoo_chart_error_not_found_maps_to_symbol_not_found() -> None:
    error = {"code": "Not Found", "description": "No data found, symbol may be delisted"}
    payload = {"chart": {"result": None, "error": error}}
    provider = yahoo(lambda r: httpx.Response(200, json=payload))
    with pytest.raises(SymbolNotFound):
        provider.get_daily_bars("NOPE", date(2026, 9, 1), date(2026, 9, 11))


def test_yahoo_profile_is_routed_elsewhere() -> None:
    with pytest.raises(ProviderAccessDenied):
        yahoo(lambda r: httpx.Response(200, json=chart_payload())).get_profile("AAPL")


def test_yahoo_network_failure_is_provider_error() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("timed out", request=request)

    with pytest.raises(ProviderError):
        yahoo(handler).get_quote("AAPL")

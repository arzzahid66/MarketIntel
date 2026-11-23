"""Yahoo Finance implementation - free daily bars (and quotes), no API key.

Yahoo's public chart endpoint serves daily OHLCV without a key:

    GET https://query1.finance.yahoo.com/v8/finance/chart/{symbol}
        ?period1=<unix>&period2=<unix>&interval=1d&events=history

That matters because Finnhub's free tier returns 403 on ``/stock/candle``,
which left every ticker on "No signal yet" unless a paid / second key
(Twelve Data) was configured. With this provider, Finnhub quotes +
Yahoo bars light up sparklines and the deterministic signal for free.

Notes / limits:
- This is an unofficial public endpoint, not a contracted SLA feed. Callers
  already degrade on ``ProviderError`` - they never crash a page - and the
  registry rate-limits us well below aggressive use.
- Server-side only, like every provider: the browser never calls Yahoo.
- Profiles are routed elsewhere (Finnhub), mirroring TwelveDataProvider.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta
from typing import Any

import httpx

from app.providers.base import (
    CompanyProfile,
    DailyBar,
    ProviderAccessDenied,
    ProviderError,
    ProviderRateLimited,
    Quote,
    SymbolNotFound,
)
from app.services.rate_limit import TokenBucket

BASE_URL = "https://query1.finance.yahoo.com"
USER_AGENT = "MarketIntel/0.1 (+https://marketintel-web-xi.vercel.app)"


class YahooFinanceProvider:
    name = "yahoo"
    is_simulated = False

    def __init__(
        self,
        bucket: TokenBucket | None = None,
        client: httpx.Client | None = None,
        timeout: float = 8.0,
    ) -> None:
        # Bucket is optional so unit tests / one-off scripts can construct the
        # provider without Redis; production wiring always passes one.
        self._bucket = bucket
        self._client = client or httpx.Client(base_url=BASE_URL, timeout=timeout)
        self._headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}

    # -- internal ---------------------------------------------------------
    def _get_chart(self, symbol: str, params: dict[str, Any]) -> dict[str, Any]:
        if not symbol or not symbol.strip():
            raise SymbolNotFound(self.name, "empty symbol")
        symbol = symbol.strip().upper()
        if self._bucket is not None:
            self._bucket.acquire()
        path = f"/v8/finance/chart/{symbol}"
        try:
            response = self._client.get(path, params=params, headers=self._headers)
        except httpx.HTTPError as exc:
            raise ProviderError(
                self.name, f"network error on {path}: {type(exc).__name__}"
            ) from exc

        if response.status_code == 429:
            raise ProviderRateLimited(self.name, "rate limited")
        if response.status_code in (401, 403):
            raise ProviderAccessDenied(
                self.name, f"{response.status_code} on {path} (access denied)"
            )
        if response.status_code == 404:
            raise SymbolNotFound(self.name, f"no chart for {symbol}")
        if response.status_code >= 400:
            raise ProviderError(self.name, f"HTTP {response.status_code} on {path}")
        try:
            data = response.json()
        except ValueError as exc:
            raise ProviderError(self.name, f"non-JSON response on {path}") from exc

        chart = data.get("chart") if isinstance(data, dict) else None
        if not isinstance(chart, dict):
            raise ProviderError(self.name, "unexpected chart payload")
        error = chart.get("error")
        if error:
            description = str(error.get("description") or error.get("code") or "chart error")
            if "not found" in description.lower() or error.get("code") == "Not Found":
                raise SymbolNotFound(self.name, description)
            raise ProviderError(self.name, description)
        result = chart.get("result") or []
        if not result:
            raise SymbolNotFound(self.name, f"no chart for {symbol}")
        first = result[0]
        if not isinstance(first, dict):
            raise ProviderError(self.name, "unexpected chart result")
        return first

    # -- MarketDataProvider ----------------------------------------------
    def get_daily_bars(self, symbol: str, start: date, end: date) -> list[DailyBar]:
        if not symbol or not symbol.strip():
            raise SymbolNotFound(self.name, "empty symbol")
        symbol = symbol.strip().upper()
        period1 = int(datetime.combine(start, time.min, tzinfo=UTC).timestamp())
        # period2 is exclusive-ish in practice; ask for a day more and filter.
        period2 = int(
            datetime.combine(end + timedelta(days=1), time.min, tzinfo=UTC).timestamp()
        )
        result = self._get_chart(
            symbol,
            {
                "period1": period1,
                "period2": period2,
                "interval": "1d",
                "events": "history",
            },
        )
        timestamps = result.get("timestamp") or []
        indicators = result.get("indicators") or {}
        quote_rows = (indicators.get("quote") or [{}])[0]
        opens = quote_rows.get("open") or []
        highs = quote_rows.get("high") or []
        lows = quote_rows.get("low") or []
        closes = quote_rows.get("close") or []
        volumes = quote_rows.get("volume") or []

        bars: list[DailyBar] = []
        for idx, ts in enumerate(timestamps):
            try:
                close = closes[idx]
                open_ = opens[idx]
                high = highs[idx]
                low = lows[idx]
            except (IndexError, TypeError):
                continue
            if close is None or open_ is None or high is None or low is None:
                continue
            session = datetime.fromtimestamp(int(ts), UTC).date()
            if not start <= session <= end:
                continue
            volume = 0
            try:
                if idx < len(volumes) and volumes[idx] is not None:
                    volume = int(volumes[idx])
            except (TypeError, ValueError):
                volume = 0
            bars.append(
                DailyBar(
                    symbol=symbol,
                    session_date=session,
                    open=float(open_),
                    high=float(high),
                    low=float(low),
                    close=float(close),
                    volume=volume,
                    source=self.name,
                )
            )
        return sorted(bars, key=lambda b: b.session_date)

    def get_quote(self, symbol: str) -> Quote:
        if not symbol or not symbol.strip():
            raise SymbolNotFound(self.name, "empty symbol")
        symbol = symbol.strip().upper()
        result = self._get_chart(symbol, {"range": "1d", "interval": "1d"})
        meta = result.get("meta") or {}
        price = meta.get("regularMarketPrice")
        if price is None:
            # Fall back to the last close in the series.
            indicators = result.get("indicators") or {}
            closes = ((indicators.get("quote") or [{}])[0].get("close") or [])
            closes = [c for c in closes if c is not None]
            price = closes[-1] if closes else None
        if not price:
            raise SymbolNotFound(self.name, f"no quote for {symbol}")
        previous_close = meta.get("chartPreviousClose") or meta.get("previousClose")
        price_f = float(price)
        prev_f = float(previous_close) if previous_close else None
        change = price_f - prev_f if prev_f else None
        change_percent = (change / prev_f * 100.0) if (change is not None and prev_f) else None
        regular_time = meta.get("regularMarketTime")
        return Quote(
            symbol=symbol,
            price=price_f,
            change=change,
            change_percent=change_percent,
            previous_close=prev_f,
            open=None,
            high=None,
            low=None,
            provider_time=(
                datetime.fromtimestamp(int(regular_time), UTC) if regular_time else None
            ),
            source=self.name,
        )

    def get_profile(self, symbol: str) -> CompanyProfile:
        raise ProviderAccessDenied(self.name, "profiles are routed to Finnhub")

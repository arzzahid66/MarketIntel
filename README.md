# Market Intelligence Platform

[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688)](https://fastapi.tiangolo.com)
[![Live demo](https://img.shields.io/badge/Live%20demo-Vercel-black)](https://marketintel-web-xi.vercel.app/)

**Live demo: https://marketintel-web-xi.vercel.app/**

Subscription market-intelligence web app: a free Big 7 dashboard with directional
signals, a categorised news and social feed, paywalled extended markets, and an AI
analyst with community chatrooms.

**Stack:** Next.js 16 · FastAPI · Postgres (Neon) · Redis (Upstash) · Stripe · LLM (RAG)

## Features

- **Live Big 7 dashboard** — real prices, sparklines and explainable, deterministic signals (no LLM decides “bullish”), pushed over server-sent events.
- **Signals that work on free data** — Finnhub free quotes + Yahoo Finance free daily bars (no key) light up signals; Twelve Data is an optional preferred bars source.
- **News & social feed** — deduplicated headlines, categorised, with per-ticker sentiment that feeds the signal.
- **AI analyst** — answers from the feed with a citation on every claim.
- **Community chatrooms** — with an automatic spam screen and moderation tooling.
- **Extended markets** — sector heatmap across 48 companies (our own treemap) and an earnings calendar; partial on Free, full on Plus and Pro.
- **Themes, legal & consent** — light / dark / auto themes, full Terms & Privacy pages, and cookie consent.
- **Plans as data** — every access decision reads `plans` + `plan_features`; there is no `if plan == "pro"` in the codebase.

## Free stack

| Layer | Free platform |
|---|---|
| Web + API hosting | Vercel |
| Database | Neon (free Postgres) |
| Cache / rate limits | Upstash (free Redis) |
| Quotes, profiles, news | Finnhub free tier |
| Daily bars (signals) | Yahoo Finance (free, no key) — Twelve Data free tier optional |
| CI + scheduled ingest | GitHub Actions |
| Optional LLM free tiers | Groq, Google Gemini (config-ready) |

**Status: Phases 1–5 built** (Phase 5 partially: extended markets, theming, legal
pages and cookie consent are done; live Stripe checkout still needs real Stripe
keys — paid-plan CTAs route to signup). Without a `FINNHUB_API_KEY` the app runs
on clearly labelled simulated data. With only `FINNHUB_API_KEY`, quotes are live
and Yahoo supplies the daily history Finnhub's free tier refuses (`/stock/candle`
returns 403), so signals and sparklines work — the dashboard only shows
“No signal yet” when fewer than 65 daily bars exist for a ticker.

Engineering conventions, architecture rules and phase status live in
[CLAUDE.md](CLAUDE.md). Read that before changing code. Copy `.env.example` to
`.env` to get started — it lists every free key and where to get it.

---

## Quick start

Requires Docker Desktop running, Python 3.11+, Node 20+.

```bash
docker compose up -d                       # Postgres (pgvector) :5433, Redis :6380

python -m venv .venv
./.venv/Scripts/python.exe -m pip install -e "./apps/api[dev]" -e "./apps/worker[dev]"
# Create .env at the repo root — CLAUDE.md §4 "Settings" lists every key.

cd apps/api
../../.venv/Scripts/python.exe -m alembic upgrade head
../../.venv/Scripts/python.exe -m app.db.seed
../../.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

In a second shell, the worker (fills prices and signals):

```bash
cd apps/worker
../../.venv/Scripts/python.exe -m worker.main
```

In a third shell:

```bash
npm install            # from the repo root - apps/web is an npm workspace
npm run dev:web        # http://localhost:3000
```

For real prices and signals, add only `FINNHUB_API_KEY` (free, quotes) to `.env` —
daily bars then come free from Yahoo Finance with no key. `TWELVEDATA_API_KEY`
(free tier) is optional and, when set, becomes the preferred bars source.

On Linux/macOS use `.venv/bin/python` instead of `./.venv/Scripts/python.exe`.

- Web: http://localhost:3000
- API docs (OpenAPI): http://localhost:8000/docs
- Readiness: http://localhost:8000/health/ready

## Tests

```bash
cd apps/api    && ../../.venv/Scripts/python.exe -m pytest      # 286 tests
cd apps/worker && ../../.venv/Scripts/python.exe -m pytest      #  15 tests
npm run test:web                                                #  47 tests
```

The Python suites run against a real Postgres (`mip_test`, created and migrated
automatically) and a real Redis (logical db 15) — not SQLite or mocks — so native enums,
`ON DELETE` rules, the Lua rate limiter and pub/sub are actually exercised. Provider
HTTP calls are mocked; no test touches the network. Every run applies the Alembic migrations and checks them for drift
against the models.

## Layout

```
apps/api      FastAPI: auth, entitlements, plan catalogue. The shared domain layer.
apps/worker   APScheduler jobs; imports the API package for models and settings.
apps/web      Next.js App Router, TypeScript, Tailwind v4.
```

## The plan matrix

Every access decision reads `plans` + `plan_features` — there is no `if plan == "pro"`
anywhere in the codebase. Changing a price or a limit is a database row, not a deploy.

| Capability | Free | Plus | Pro |
|---|---|---|---|
| Big 7 dashboard | Yes | Yes | Yes |
| News/social feed (all categories) | Yes | Yes | Yes |
| Custom tickers | — | 15 | Unlimited |
| Sector heatmap + earnings calendar | Sector totals, 7-day calendar | Full | Full |
| AI analyst messages | 5 / day | 50 / day | Fair use |
| Chatrooms | Read-only | Read + post | Read + post |
| Data refresh interval | 5 min | 60 sec | 15 sec |

Plan prices and limits come from the database plan catalogue shown live on /pricing.

## Licence

Proprietary — client project.

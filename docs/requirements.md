# Requirements: Mini Morning Brief (product brand: MarketLens)

Condensed from the [assignment](https://docs.google.com/document/d/1ea_8lwF3sBf0HloB7gJm28fMH-XeGT6L6-3xU_actRg/edit), read 24 Dec 2026. The assignment wins if this file disagrees with it.

Scope: single user, no login, 4–8 hours. Due 27 Dec 2026, 11:59 pm IST. The brief is factual only: never buy/sell/hold, targets or predictions, and no AI-written text.

Approved interpretations of these rules are in [discovery.md](discovery.md), section 3.

## Must have

**Import job** (Python preferred)
- [x] Load the sample CSV into PostgreSQL; a second run creates no duplicates
- [x] Handle the bad rows and log what was skipped
- [ ] Explain the bad-row choice in the README

**Brief engine**
- [x] Runs for a given date (default: latest date in the data) for every watchlist stock
- [x] "Previous 20 days" = that stock's 20 trading days before the brief date, excluding it

| Fact | Calculation |
|---|---|
| Close | close on the brief date |
| Day change % | (close − previous trading day's close) ÷ previous close × 100 |
| Volume ratio | volume ÷ average volume of the previous 20 days |
| 20-day high / low | highest / lowest **close** of the previous 20 days |

| Flag | Level | Rule |
|---|---|---|
| Large move | Critical | change ≥ 5%, up or down |
| Notable move | Caution | change ≥ 2% and < 5%, up or down |
| Volume spike | Caution | volume ratio ≥ 2.0 |
| New 20-day high | Info | close > 20-day high |
| New 20-day low | Info | close < 20-day low |

- [x] Fewer than 21 trading days up to the brief date: "Not enough history", no flags
- [x] Order: highest flag level (Critical, Caution, Info, none), then size of day change, largest first
- [x] Sentence from a code template using only calculated facts, e.g. "ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume."

**API** (NestJS + TypeScript)
- [x] `GET /instruments`; `GET /watchlist`, `POST /watchlist`, `DELETE /watchlist/:symbol`; `GET /brief?date=YYYY-MM-DD`
- [x] Input validation and clear errors (unknown symbol, date with no data)

**Web** (Next.js + TypeScript)
- [x] Watchlist page: add and remove stocks
- [x] Brief page: one card per stock with facts, flags coloured by level, one sentence
- [x] "Data as of 17 Dec 2026"; works on a phone

**Technical**
- [x] One command starts database, API and web locally
- [ ] Web on Vercel (free); API and database on any free host; sample data loaded; stays up through review
- [x] Schema created by migrations
- [x] Unit tests: calculations, every flag rule, not enough history, ordering
- [x] No secrets in the repo; `.env.example` provided

## Optional (one or two at most, after the core is tested)
Date picker (done); sector summary; rebuild endpoint with caching; GitHub Actions tests; auto-deploy from main.

## Submission
- [ ] CV, current and expected CTC, notice period
- [ ] Live Vercel link and private GitHub repo link
- [ ] README: setup, bad rows, key decisions, future improvements, time spent
- [ ] Optional screen recording, up to 5 minutes

The interview includes a live demo from import to brief, a code walkthrough and a live code change.

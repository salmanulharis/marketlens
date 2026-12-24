# Discovery and technical plan

Status: **approved with revisions** by the technical lead, 24 Dec 2026. Progress is tracked in [status.md](status.md).

## 1. Dataset audit

File: `data/mini_morning_brief_sample_data.csv`, the unmodified Google Sheets export.
SHA-256 `45b0ed72babc11101631c47a8fe562055c5e1128826413248d5f4311fcba6af9`. UTF-8, no BOM, CRLF.
Line numbers count the header as line 1.

| Measure | Result |
|---|---|
| Data rows | 445 (all have 9 fields) |
| Invalid rows | 3 |
| Exact duplicate rows | 1 |
| Rows to load | **441** |
| Stocks / trading dates | 8 / 61 (2026-09-21 to 2026-12-17) |
| Conflicting duplicates among valid rows | 0 |
| Inconsistent name or sector, stray whitespace, weekend dates | 0 |

| Line | Key | Problem | Effect of skipping |
|---|---|---|---|
| 145 | BHARATCHEM 2026-12-11 | volume is empty | none: valid row at line 176 |
| 322 | CORALBANK 2026-13-01 | month 13 | none: CORALBANK has all 61 dates |
| 395 | EVERGREENFMCG 2026-12-04 | close −5, high < low | none: valid row at line 177 |
| 153 | ALPHAENG 2026-11-04 | exact copy of line 7 | none |

Coverage: six stocks have all 61 dates. GANGAPHARMA has 60 (2026-12-04 absent from the file). HORIZONAUTO has 15, starting 2026-11-27. No stock trades on weekdays 2 Oct, 20 Oct or 9 Nov (consistent with market holidays).

## 2. Import policy

1. Missing or unexpected header: abort, change nothing.
2. Validate each row **before** looking for duplicates, so a bad row can never displace a good one.
3. Reject, never repair, a row with: a blank field; an invalid ISO date; a price that is not a positive decimal with at most 2 places; a volume that is not a whole number ≥ 0; high below, or low above, any of open/high/low/close.
4. Identical valid rows for one (symbol, date): keep one, log the rest.
5. Conflicting valid rows for one (symbol, date): reject all of them. The file is unordered, so neither "first" nor "last" means "correct". (None in this file.)
6. Conflicting name or sector for a symbol: abort. (None in this file.)
7. Load in one transaction. Only new rows are added. If a stored row differs from the file, **the stored row stays** and a `stored_price_kept` or `stored_instrument_kept` warning is logged, so market data never changes unnoticed. To correct stored data, fix it deliberately in the database.
8. Never delete: rows missing from a later file stay, and a rejected or conflicting source row leaves any stored row unchanged. The importer never touches the watchlist.
9. Log line number, key and reasons for every skipped row as structured logs, then a summary with the counts. Storing import history is a possible later improvement. Skipped rows still exit 0; file or database failures exit non-zero.

## 3. Rule interpretations

| Question | Decision |
|---|---|
| Rounding | Decimal.js on unrounded values; round for display only. Close and change 2 dp, sentence ratio 1 dp as in the assignment's example. More decimals are shown when rounding would reach a flag limit the value did not reach (1.96 stays 1.96, not 2.0) |
| "Size of the day change" | Absolute value; ties break by symbol, A–Z |
| Default date | Latest date across all data, not just the watchlist |
| Date with no data for any stock | 404; never substitute another date |
| Date has data, but not for this stock | Card says "No data for this date"; no facts or flags. Checked before history length |
| Fewer than 21 records | Card says "Not enough history". Close and, if a previous close exists, day change are shown; volume ratio and 20-day high/low are null; never any flags. The sentence uses only the available facts |
| Card order | Highest flag level, then absolute unrounded change (largest first), then cards with no change value, then symbol A–Z |
| Missing facts | A null fact never creates a flag |
| High/low flags | Strict comparison; equal to the high or low is not a flag |
| Zero average volume | Ratio is null and no spike flag; no division by zero |
| Change that rounds to 0.00% | "up/down less than 0.01%"; exactly zero is "unchanged" |

## 4. Expected brief for 2026-12-17

From an independent throwaway script, all 8 stocks on the watchlist, in the expected order. Use as an end-to-end check, never as application data.

| Stock | Close | Change % | Volume ratio | 20d high | 20d low | Flags |
|---|---|---|---|---|---|---|
| DELTAPOWER | 337.43 | −6.4020 | 3.0587 | 360.51 | 333.40 | Large move, Volume spike |
| FALCONIT | 1636.92 | +5.7818 | 1.0067 | 1592.95 | 1494.95 | Large move, New 20-day high |
| ALPHAENG | 1412.71 | +3.1996 | 2.6422 | 1385.55 | 1274.00 | Notable move, Volume spike, New 20-day high |
| BHARATCHEM | 702.29 | −0.8485 | 1.1751 | 708.30 | 675.98 | none |
| CORALBANK | 771.40 | +0.4009 | 0.9168 | 811.70 | 768.32 | none |
| GANGAPHARMA | 816.95 | +0.2208 | 1.1880 | 856.76 | 793.81 | none |
| HORIZONAUTO | 466.44 | +0.0450 | – | – | – | none: Not enough history (15 of 21) |
| EVERGREENFMCG | 1827.50 | +0.0016 | 1.1080 | 1903.64 | 1825.12 | none |

Other useful real cases:
- EVERGREENFMCG 2026-11-16: +1.9979% must **not** be flagged, and displays as 1.998%.
- GANGAPHARMA 2026-12-04: no data for this date.
- GANGAPHARMA 2026-12-17: its 20-record window starts 18 Nov; other stocks' start 19 Nov.
- 2026-10-21 is the first date with 21 records for the fully covered stocks.

## 5. Architecture

```
Browser -> Next.js (Vercel) --/api/* rewrite--> NestJS (Vercel) -> PostgreSQL (Neon)
                                Python importer (run by hand) ------^
```

```
apps/api/            NestJS: instruments, watchlist, brief modules
  src/brief/engine/  pure functions: facts, flags, ordering, sentence
  migrations/        node-pg-migrate SQL files
apps/web/            Next.js: / (brief), /watchlist
importer/            Python: parse, validate, load; tests/
data/                original CSV
docs/
Dockerfile  docker-compose.yml  .env.example  README.md
```

- The engine takes plain rows and returns plain results: no NestJS, SQL or clock.
- The API builds the sentence and flags; the web app only displays them.
- The rewrite keeps browser calls same-origin, so no CORS setup is needed.
- No shared-types package: the web app keeps one small response-types file.
- Dates stay strings end to end (`pg` otherwise turns DATE into a timezone-shifted JS Date); NUMERIC and BIGINT are also read as strings.

Versions: Node 24, Next 16, **NestJS 11 with TypeScript 5.9**, Jest 30, PostgreSQL 17, Python 3.13, Psycopg 3. TypeScript `latest` is 7.1, which ts-jest does not support (`<7`); NestJS 12 is ESM-only, which adds friction with Jest. Confirmed in Phase 2; exact pins are in the package files.

## 6. Schema

Three tables: `instruments`, `daily_prices`, `watchlist`. The source of truth, including constraints, is [0001_create-core-tables.sql](../apps/api/migrations/0001_create-core-tables.sql).

## 7. API

| Endpoint | Success | Errors |
|---|---|---|
| `GET /instruments` | 200 `[{symbol, name, sector}]` | |
| `GET /watchlist` | 200 `[{symbol, name, sector, addedAt}]` | |
| `POST /watchlist` `{symbol}` | 201 item | 400 invalid body, 404 unknown symbol, 409 already added |
| `DELETE /watchlist/:symbol` | 204 | 404 not on the watchlist |
| `GET /brief?date=` | 200 brief | 400 invalid date, 404 no data for the date |

Symbols are trimmed and upper-cased. An empty watchlist returns 200 with `cards: []`.
Error shape: `{statusCode, code, message}`. Codes: `INVALID_SYMBOL`, `INVALID_DATE`, `UNKNOWN_SYMBOL`, `ALREADY_ON_WATCHLIST`, `NOT_ON_WATCHLIST`, `NO_DATA_FOR_DATE`, `NO_MARKET_DATA` (nothing imported yet). Other errors use the HTTP status name, e.g. `NOT_FOUND`. Every response is sent with `Cache-Control: no-store`.

```json
{ "date": "2026-12-17",
  "cards": [{
    "symbol": "ALPHAENG", "name": "Alpha Engineering Ltd", "sector": "Capital Goods",
    "status": "OK", "statusMessage": null, "tradingDays": 21,
    "facts": { "close": "1412.71", "dayChangePercent": "3.20", "volumeRatio": "2.64",
               "high20": "1385.55", "low20": "1274.00" },
    "flags": [{ "code": "NOTABLE_MOVE", "label": "Notable move", "level": "CAUTION" }],
    "sentence": "ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.6 times its 20-day average volume."
  }] }
```
(Flags shortened.) `status` is `OK`, `NOT_ENOUGH_HISTORY` or `NO_DATA`; `statusMessage` holds the text to show ("Not enough history", "No data for this date"); `tradingDays` counts available records up to 21 (null for `NO_DATA`); facts are rounded to 2 decimals for display, with extra decimals where 2 would mislead (1.9979% is sent as `1.998`, and `0.00` always means no change at all); for `NOT_ENOUGH_HISTORY` the three lookback facts are null; for `NO_DATA` every fact and the sentence are null.

## 8. Tests

- **Engine (Jest):** each fact; brief date excluded from the window; exactly 20 and 21 records; ±2%, ±5% and 2.0 ratio at, just below and just above; high/low equality; combined flags; every ordering level and tie; sentence up, down, unchanged and near zero; missing brief-date row; zero average volume.
- **Importer (Pytest):** each rejection reason; bad row before and after its valid twin; identical and conflicting duplicates; bad header; the real file gives 441/3/1; second run changes nothing (real PostgreSQL).
- **API (Supertest, real PostgreSQL):** each endpoint's success and error cases; the table in section 4 end to end.
- **Web (Playwright, real stack):** content and order match the API, five widths, accessibility scan, dates, empty, loading and error states, keyboard use, watchlist changes.

## 9. Deployment

Two Vercel projects from one repo (`apps/web`, `apps/api`), with the API in Singapore (`sin1`, set in the Vercel project settings) beside Neon `ap-southeast-1`; no Mumbai region was found for Neon. The API uses Neon's pooled URL with a small pool; migrations and imports run from a local machine over the direct URL.

| Risk | Handling |
|---|---|
| Hobby cannot deploy private repos owned by a GitHub organisation, and commits must be authored by the Vercel account owner | Keep the repo on the personal GitHub account linked to Vercel |
| Neon free sleeps after 5 idle minutes and cannot be kept awake | Loading state and a connection timeout; open the app before the demo |
| NestJS on Vercel in a pnpm monorepo is untested here | Deploy a health endpoint early; use Render only if Vercel proves unsuitable |
| Hobby is for non-commercial use | Fits a job assignment |
| The live watchlist is public, writable and shared by all visitors | Accept and state in the README. Seed all 8 stocks once, by an explicit command; never on startup or deploy |

## 10. Phases

1. Discovery (this document).
2. Scaffold, migrations, Compose; early hosted deploy of a health endpoint.
3. Importer and its tests.
4. Brief engine and its tests.
5. API and its tests.
6. Web app, including mobile and empty, loading and error states.
7. Clean-clone check, production deploy, README, owner walkthrough of the code.
8. If time allows: date picker, then a GitHub Actions test workflow.

# MarketLens — Mini Morning Brief

A small full-stack app for traders. Add stocks to a watchlist, and MarketLens turns end-of-day prices into a short, factual brief for each one: what changed, and which written rules were met. It never gives advice, targets or predictions.

**Live app:** https://marketlens-web-kappa.vercel.app (the first visit after a quiet period can take a few seconds)
**Live API:** https://marketlens-api-chi.vercel.app/brief

![Morning Brief on a desktop](docs/screenshots/brief-desktop.png)

More screenshots: [brief on a phone](docs/screenshots/brief-mobile.png), [watchlist](docs/screenshots/watchlist-desktop.png), [watchlist on a phone](docs/screenshots/watchlist-mobile.png), [an earlier date with missing data](docs/screenshots/brief-earlier-date.png).

## Quick start

You need [Docker](https://docs.docker.com/get-docker/) with Compose, and free ports 3000, 3001 and 5433.

```
docker compose up --build
```

Open http://localhost:3000. The first build takes a minute or two. Compose creates the database, runs the migrations, imports the sample CSV, then starts the API and the web app. The watchlist starts empty, so add some stocks first.

`docker compose down` stops everything and keeps your data. `docker compose down -v` also deletes the data.

## How it works

```
sample CSV ──> importer (Python) ──> PostgreSQL <── API (NestJS) <── web app (Next.js) <── browser
```

| Part | Folder | Built with |
|---|---|---|
| Import job | [importer/](importer) | Python 3.13, Psycopg 3 |
| Database schema | [apps/api/migrations/](apps/api/migrations) | PostgreSQL, node-pg-migrate |
| Brief engine | [apps/api/src/brief/engine/](apps/api/src/brief/engine) | Plain TypeScript, Decimal.js |
| API | [apps/api/](apps/api) | NestJS 11 |
| Web app | [apps/web/](apps/web) | Next.js 16, Tailwind CSS 4 |

The browser only talks to the web app, which forwards `/api/*` to the API. That keeps requests on one origin, so no CORS setup is needed.

There are three tables: `instruments`, `daily_prices` (one row per stock and date) and `watchlist`. Keys, foreign keys and checks in the database also reject duplicates and impossible prices.

## Import job and bad rows

The sample file has 445 rows:

| Result | Rows | Lines in the file |
|---|---|---|
| Loaded | 441 | |
| Invalid | 3 | 145 (no volume), 322 (month 13), 395 (close of −5) |
| Exact duplicate | 1 | 153 (same as line 7) |

- **Reject, never repair.** A guessed price would be a made-up fact. Each skipped row is logged with its line number and reasons.
- **Validate first, then remove duplicates.** Line 145 is a bad row that appears before the good row for the same stock and date. Removing duplicates first would have kept the wrong one.
- **Two valid rows that disagree are both rejected.** The file is not in date order, so nothing shows which one is right. The sample file has no such case.
- **Safe to repeat.** Everything loads in one transaction, and a second run adds nothing.
- **Stored prices are never overwritten.** If a later file disagrees with a stored price, the stored price stays and a warning is logged. To correct one, delete that row from `daily_prices` and import the corrected file.
- **The watchlist is never touched.**

## Brief engine

The rules are pure functions with no database or framework code. [build-cards.ts](apps/api/src/brief/engine/build-cards.ts) is the place to start reading.

- **"Previous 20 days" means trading records**, not calendar days. The brief date is not included. If a stock missed a day, its window reaches one record further back.
- **Flags use exact values.** The rules multiply instead of dividing, so rounding cannot move a value across a limit. A rise of 1.9979% is not flagged, and is shown as 1.998% rather than 2.00%.
- **Fewer than 21 records** shows "Not enough history", with the close and day change if they exist, and no flags.
- **No record on the date** shows "No data for this date". An earlier price is never used instead.
- **Order:** highest flag level, then size of the day change in either direction, then symbol.
- **Sentences** come from a code template and use only the calculated facts.

The results were compared with a separate Python calculation for every stock on all 61 trading dates, and they matched.

## API

| Request | Success | Errors |
|---|---|---|
| `GET /instruments` | 200 | |
| `GET /watchlist` | 200 | |
| `POST /watchlist` with `{"symbol": "ALPHAENG"}` | 201 | 400 invalid, 404 unknown stock, 409 already added |
| `DELETE /watchlist/:symbol` | 204 | 400 invalid, 404 not on the watchlist |
| `GET /brief?date=YYYY-MM-DD` | 200 | 400 invalid date, 404 no data for the date |
| `GET /health` | 200 | 503 database unavailable |

Without `date`, the brief uses the latest date in the data.

```
curl -X POST http://localhost:3001/watchlist -H "Content-Type: application/json" -d '{"symbol":"ALPHAENG"}'
curl "http://localhost:3001/brief?date=2026-12-17"
```

Every error has the same shape:

```json
{ "statusCode": 404, "code": "NO_DATA_FOR_DATE", "message": "There is no market data for 2026-10-02" }
```

## Development without app containers

You need Node.js 24, pnpm 11, Python 3.13, and Docker for the database.

```
pnpm install
cp .env.example .env
pnpm db:up            # PostgreSQL on port 5433
pnpm db:migrate
```

Set up the importer and load the data. These commands are for macOS and Linux; on Windows, use `.venv/Scripts/` instead of `.venv/bin/`.

```
cd importer
python -m venv .venv
.venv/bin/python -m pip install -e ".[dev]"
DATABASE_URL=postgresql://marketlens:marketlens@127.0.0.1:5433/marketlens \
  .venv/bin/python -m marketlens_importer ../data/mini_morning_brief_sample_data.csv
cd ..
```

Then run `pnpm dev`. The web app is on port 3000 and the API on 3001. Stop the Compose `web` and `api` containers first if they are running.

| Variable | Used by | Meaning |
|---|---|---|
| `DATABASE_URL` | API, migrations, importer | PostgreSQL connection string |
| `PORT` | API | Port to listen on; 3001 by default |
| `API_URL` | Web app | Where `/api/*` is forwarded; read when the web app starts or builds |

## Tests

```
pnpm test                  # brief engine and API unit tests
pnpm test:integration      # API against real PostgreSQL, using the real importer
pnpm test:browser          # browser tests against the running Docker stack
cd importer && .venv/bin/python -m pytest
```

- The integration and importer tests need the database running and the importer's `.venv`. They use temporary databases.
- The browser tests need `pnpm --filter web exec playwright install chromium` once. They change the watchlist and then restore it.
- Other checks: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`.

## Deployment

The web app and API are two Vercel projects built from this repository. The database is Neon PostgreSQL. The API and database are both in Singapore.

- The API uses Neon's pooled connection. Migrations and imports are run by hand over the direct connection, so a deployment never changes data.
- Credentials exist only as Vercel environment variables.
- The hosted watchlist was filled once by hand through the API. Nothing refills it automatically.

## Trade-offs and limitations

- **One shared watchlist.** There are no accounts, as the assignment allows, so every visitor to the live app sees and changes the same list.
- **Static, fictional data** from 21 Sep to 17 Dec 2026.
- **Cold starts.** The free database sleeps when idle, so the first request is slower.
- **Response types are written twice**, in the API and the web app. A shared package seemed too much for one endpoint's types.
- **Browser tests run in Chromium only**, not in Safari or Firefox.
- **Four moderate audit warnings** in `glob` and `minimatch`, which only the test runner and build tool use.

## With more time

- Run the tests in GitHub Actions on every push.
- Keep a history of imports in the database, including skipped rows.
- Generate the web app's types from the API.
- Test in Safari and Firefox, and on real phones.

## Time spent

TO BE CONFIRMED BY SALMANUL

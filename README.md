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

## Deployment and releases

The web app and API are two Vercel projects built from this repository. The database is Neon PostgreSQL. The API and database are both in Singapore.

- The API uses Neon's pooled connection. The connection string exists only as a Vercel environment variable, and the web app never receives it.
- The hosted watchlist was filled once by hand through the API. Nothing refills it automatically.

### Only a version tag deploys

[release.yml](.github/workflows/release.yml) runs when a tag such as `v1.0.0` is pushed. Commits, branches, merges and pull requests never deploy, and Vercel's own Git deployments are switched off in each app's `vercel.json`.

```
tag v1.2.3 ──> validate tag ──> code checks and tests ──┐
                            └─> Docker setup and browser tests ──┴─> deploy API ──> check health ──> deploy web ──> smoke test
```

Any failure stops the release. The tag must be a full version (`vMAJOR.MINOR.PATCH`) on a commit that is part of `main`. Tests use a throwaway database, never the production one.

To release:

```
git switch main && git pull
git tag -a v1.0.1 -m "MarketLens v1.0.1"
git push origin v1.0.1
gh run watch
```

Never move or reuse a published tag. If a release fails, fix the cause on `main` and push a new version.

**Verify:** the workflow confirms that both public addresses serve the tagged commit, then checks the live pages and API without changing the watchlist. The run summary shows the result.

**Roll back:** run `vercel rollback` for the affected project, or choose an earlier deployment in the Vercel dashboard. Then fix the problem and release a new version. A rollback does not change the database.

**Repository secrets:** `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_API_PROJECT_ID`, `VERCEL_WEB_PROJECT_ID`.

### Production database

Releases never migrate, import or reset anything. When the schema has to change:

1. Add a new migration file. Never edit one that has already run.
2. Make it work with the version that is live now, for example by adding a column before using it.
3. Create a Neon branch as a backup.
4. Run `pnpm db:migrate` with `DATABASE_URL` set to Neon's direct (unpooled) connection string.
5. Push the release tag.

## Trade-offs and limitations

- **One shared watchlist.** There are no accounts, as the assignment allows, so every visitor to the live app sees and changes the same list.
- **Static, fictional data** from 21 Sep to 17 Dec 2026.
- **Cold starts.** The free database sleeps when idle, so the first request is slower.
- **Response types are written twice**, in the API and the web app. A shared package seemed too much for one endpoint's types.
- **Browser tests run in Chromium only**, not in Safari or Firefox.
- **Four moderate audit warnings** in `glob` and `minimatch`, which only the test runner and build tool use.

## With more time

- Run the tests on every push too, not only for releases.
- Keep a history of imports in the database, including skipped rows.
- Generate the web app's types from the API.
- Test in Safari and Firefox, and on real phones.

## Use of AI tools

This assignment was completed with AI-assisted development. ChatGPT supported planning, architecture, design and technical review. Claude Code wrote most of the code, tests and documentation, and helped with deployment. I directed the work as product owner, gave the approvals at each phase and authorized the release.

## Time spent

About 2 hours of elapsed time on 24 Dec 2026, from the first project session to the first release. This covers planning, AI-assisted development, reviews, testing and deployment preparation. It is estimated from session timestamps and Git history, so it is not a count of hands-on hours and leaves out any work done outside those sessions.

# MarketLens (Mini Morning Brief)

Take-home assignment: a watchlist app that turns sample end-of-day prices into a short, factual brief.

- Current progress: `docs/status.md` (update it when a phase changes)
- Requirements: `docs/requirements.md`
- Dataset audit, approved rule interpretations, API contract, reference results: `docs/discovery.md`

## Constraints
- Work in phases. Stop after each one for technical lead review.
- Do not create or deploy hosted resources without Salmanul's explicit authorization.
- Factual output only: no advice, targets, predictions or AI-written text.
- No hard-coded results. Never apply flag rules to rounded values. A null fact never creates a flag.
- Never substitute another date for missing data.
- Three tables only. Schema changes go in a new migration.
- Never reset or refill the watchlist on startup, import or deploy.
- Dates stay `YYYY-MM-DD` strings; prices never become JS floats.
- Do not edit the CSV in `data/`.
- No auth, Redis, queues, LLMs or extra features. Keep code small: the owner must be able to explain every line.

## Layout
- `apps/api`: NestJS 11. `apps/web`: Next.js 16, forwards `/api/*` to the API. `importer`: Python 3.13.

## Commands
```
docker compose up --build      # whole system
pnpm install
pnpm db:up                     # PostgreSQL on port 5433
pnpm db:migrate                # needs .env (copy .env.example) or DATABASE_URL
pnpm dev                       # web on 3000, API on 3001
pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm format:check
```
TypeScript stays on 5.9: ts-jest does not support 7.

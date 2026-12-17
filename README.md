# EXPIM — management analytics prototype

Prototype of an internal management-analytics module for a marketplace business (Ozon + Wildberries):
goods receipts, sales, returns, FIFO cost of goods sold, stock valuation, revenue / expenses / profit / margin per product and per marketplace, period filter, calculation drill-down, and adding new operations with automatic recalculation.

The authoritative document is [`docs/PLAN.md`](docs/PLAN.md) (Russian); if this file or [`AGENTS.md`](AGENTS.md) disagrees with the plan, the plan wins and the disagreement is fixed in the same change.

**Repository:** https://github.com/i-Living/expim-test-task — work is done in `feature/*` branches, PRs go into `main`, gated by `bun run check` (see `AGENTS.md` → Git workflow and `docs/PLAN.md` §9 Gitflow).

**Stack:** Bun 1.4 + `bun:sqlite` backend (Hono 5 routes served by `Bun.serve`, zod 4 validation on query and POST, typed `hc` API client), Vite 8 (Rolldown) + React 19.3 + TypeScript + Tailwind CSS 4 + shadcn/ui (Base UI) + TanStack Query 5 frontend, SQLite file database, Biome 2.6 for lint and format. Money is stored as integer rubles; the interface is bilingual (RU / EN).

## Run

`~/.bun/bin/bun` (bun 1.4.4) is not on the default PATH in this environment:

```
export PATH="$HOME/.bun/bin:$PATH"
bun install
```

Development (API on `:3000` + Vite on `:5173` with `/api` proxy):

```
bun run seed        # recreate data/expim.db and load fixtures (2531 documents)
bun run dev         # http://localhost:5173
```

Production-style single process (serves the built UI and `/api` on `:3000`):

```
bun run build       # vite build -> web/dist
bun run start       # http://localhost:3000
```

Other commands:

```
bun run dev:api     # backend only, :3000 (bun --watch)
bun run dev:web     # frontend only, :5173
bun test            # 9 tests on in-memory SQLite (API via app.request())
bun run check       # tsc --noEmit + biome check + bun test --coverage
```

The server also migrates the database and imports fixtures automatically when the database is empty, so `bun run dev` works on a fresh checkout without a manual seed.

What you see on the screen (one vertically scrolling page):

1. Period bar (default 2026-12-01 … 2026-12-31) and marketplace filter.
2. KPI strip — revenue, COGS, expenses, profit, margin, stock value, each labelled with its definition; every figure is a button that opens a sheet with the sale lines behind it (stock scrolls to the stock block).
3. Profit by product, sorted by profit, including products without sales (margin shown as `—`).
4. By marketplace — the same money per channel plus the expense structure (commission, logistics, advertising).
5. Stock — FIFO lots: product, received date, quantity left, unit cost, value.
6. Operations feed — receipts, sales and returns by date descending; clicking a sale expands `SaleDetail` (FIFO lot allocations, expenses by kind, returns with refund, returned commission and whether the unit went back to a lot or was scrapped, shortfall badge, totals). Below the feed are forms for a new receipt, sale and return; submitting invalidates the whole query cache and every figure recalculates. A sale that exceeds available stock is allowed and flagged as a shortfall warning.

Language switch RU/EN is in the header and persists in `localStorage`; numbers and dates follow the locale.

## Data model and calculation rules

- Facts are append/upsert by `(source, external_doc_id)`: receipts, sales, returns, expenses. Marketplace fixtures (`fixtures/ozon/*.json`, `fixtures/wb/*.json`) are shaped like API responses and imported through mock connectors (`src/connectors/`); raw payloads stay in `raw_payloads` with a content hash, so re-import is idempotent (`POST /api/import/fixtures` → `{ inserted, updated, unchanged }`). Internal purchase receipts live in `fixtures/receipts.json`.
- Lots are `receipt_items` ordered by `(received_at, id)`. `sale_item_allocations` is a recomputed projection and the only source of COGS. Any mutation triggers a full deterministic chronological replay in one transaction: sales by `sold_at`, restock returns by `returned_at`, sales first on the same date.
- Returns: `restock = 1` returns units into the original lots from `return_item_lots` (distributed in reverse allocation order) and reduces the allocation — COGS drops, stock grows; `restock = 0` scraps the unit — COGS stays and stock does not grow (`scrapped_qty`). `fee_refund_rub` reduces the sale's expenses. Validation: returned quantity per sale line ≤ sold quantity, `returned_at` ≥ `sold_at`, restock quantity ≤ allocated quantity; violations return 400.
- Money is stored as integer rubles (`_rub` columns); margin = profit / revenue, `null` on zero revenue.
- Reporting SQL lives in `sql/` and is executed by `src/domain/metrics.ts`: `profit_by_sale.sql`, `stock.sql`, `expenses_by_marketplace.sql`.

Reference numbers from the assignment are asserted in `bun test`: `tests/fifo.test.ts` builds the assignment dataset through core operations and checks with returns — revenue 4 200 ₽, COGS 3 000 ₽, expenses 1 020 ₽, profit 180 ₽, margin 4.29 %, stock 3 800 ₽; without returns — 6 900 / 4 000 / 1 290 / 1 610 ₽, margin 23.33 %. Fixtures are extended with a larger demo dataset: 20 products (realistic names; the assignment SKU-A and SKU-B are «Футболка хлопковая» and «Набор носков, 3 пары»), 30 sales per product (600 sales, 15 per marketplace), 71 receipts, 20 returns and expenses for every sale. Its totals are revenue 1 615 500 ₽, COGS 942 400 ₽, expenses 476 336 ₽, profit 196 764 ₽, margin 12.18 %, stock 159 850 ₽, asserted in `tests/api.test.ts`.

## HTTP API

GET endpoints (report queries take `from`, `to` as `YYYY-MM-DD`, optional `marketplace=ozon|wb`; `:id` in `/api/sales/:id` is `sale_item_id`):

- `GET /api/summary` — revenue, COGS, expenses, profit, margin, stock value.
- `GET /api/products` — per-product metrics and stock (products without sales included, margin `null`).
- `GET /api/marketplaces` — per-marketplace metrics and expense breakdown by kind.
- `GET /api/sales` — sale line registry (quantity, returned, revenue, COGS, expenses by kind, profit, margin).
- `GET /api/sales/:id` — sale line detail: documents, FIFO allocations, expenses, returns, totals.
- `GET /api/receipts` / `GET /api/stock` / `GET /api/returns` — registries without a period.

POST endpoints (manual operations get `source = 'manual'`, `external_doc_id = 'manual:<uuid>'`):

- `POST /api/receipts` — `{ received_at, doc_number?, product_id, qty, unit_cost_rub }` → 201 `{ id }`.
- `POST /api/sales` — `{ sold_at, marketplace, doc_number?, product_id, qty, unit_price_rub }` → 201 `{ id }`.
- `POST /api/returns` — `{ returned_at, sale_item_id, qty, refund_rub, fee_refund_rub, restock }` → 201 `{ id }`.
- `POST /api/import/fixtures` — re-import fixtures → `{ inserted, updated, unchanged }`.

Errors use one JSON shape: `{ "error": { "code": "validation_error" | "not_found" | "internal_error", "message": "..." } }`.

## Project layout

```
src/db/          schema.sql, client (foreign_keys, WAL, savepoint transactions), migrate
src/domain/      money, fifo, recalc, returns, records, metrics, period, errors, types
src/connectors/  mock.ts (fetchPeriod reading fixtures), normalize.ts (raw payloads, upsert, import)
src/api/         routes.ts (Hono 5 app, zod schemas, error shape), server.ts (Bun.serve + static)
src/seed.ts      recreate data/expim.db and import fixtures
web/             Vite + React UI, shadcn/ui primitives in web/src/components/ui, i18n.ts, api.ts
sql/             profit_by_sale.sql, stock.sql, expenses_by_marketplace.sql
fixtures/        ozon/*.json, wb/*.json (API-shaped), receipts.json (internal purchases)
tests/           8 business-logic tests + api.test.ts (app.request(), in-memory SQLite)
docs/            TZ.md (original assignment), PLAN.md (plan-spec), ANSWERS.md (all questions), ANSWERS-3.md (part 3 answers)
```

## Scope boundaries

In scope: the prototype above on the assignment dataset extended with a larger demo dataset, with simulated marketplace API responses.
Out of scope: real marketplace accounts, auth and roles, taxes and overhead costs, payout reconciliation, multi-user work, mobile layout, dark theme, CI pipeline (the gate is local `bun run check`).

## Documents

- [`docs/TZ.md`](docs/TZ.md) — the original assignment text, as received.
- [`docs/PLAN.md`](docs/PLAN.md) — plan-spec (authoritative), including the decision table in §14 and per-phase run facts in §12.
- [`docs/ANSWERS.md`](docs/ANSWERS.md) — combined list of answers to every question and requirement in the assignment.
- [`docs/ANSWERS-3.md`](docs/ANSWERS-3.md) — answers to assignment part 3 in full.
- [`AGENTS.md`](AGENTS.md) — how to work in this repository: map, commands, conventions, invariants, boundaries.

# EXPIM — management analytics prototype

Prototype of an internal management-analytics module for a marketplace business (Ozon + Wildberries):
goods receipts, sales, returns, FIFO cost of goods sold, stock valuation, revenue / expenses / profit / margin per product and per marketplace, period filter, calculation drill-down, and adding new operations with automatic recalculation.

**Status: phases 1–4 closed** — core domain, 9 tests, Hono API, the bilingual web UI (`bun run dev` → http://localhost:5173, `bun run build && bun run start` → http://localhost:3000) and idempotent fixture re-import (`POST /api/import/fixtures`) are in place; phases 5–6 remain (per-phase status in `docs/PLAN.md` §12). The authoritative document is [`docs/PLAN.md`](docs/PLAN.md) (Russian); if this file or [`AGENTS.md`](AGENTS.md) disagrees with the plan, the plan wins and the disagreement is fixed in the same change.

**Repository:** https://github.com/i-Living/expim-test-task — work is done in `feature/*` branches, PRs go into `main`, gated by `bun run check` (see `AGENTS.md` → Git workflow and `docs/PLAN.md` §9 Gitflow).

**Stack:** Bun 1.4 + `bun:sqlite` backend (Hono 5 routes served by `Bun.serve`, zod 4 validation on query and POST, typed `hc` API client), Vite 8 (Rolldown) + React 19.3 + TypeScript + Tailwind CSS 4 + shadcn/ui + TanStack Query 5 frontend, SQLite file database, Biome 2.6 for lint and format. Money is stored as integer rubles; the interface is bilingual (RU / EN).

## What is specified

- Architecture: modular monolith — connectors → raw payloads → domain facts → recomputable projections → reporting → web UI (`docs/PLAN.md` §4).
- Data model: products, marketplace listings, receipts and FIFO lots, sales, FIFO allocations, expenses, financial operations, import journal (`docs/PLAN.md` §6).
- Marketplace integration rules: connector contract, idempotency, backdated data, completeness control (`docs/PLAN.md` §5).
- Metrics, FIFO and return rules, reference numbers for the test dataset (`docs/PLAN.md` §3).
- Returns: a return reduces the sale's revenue and returned commission; `restock = 1` puts the unit back into the original FIFO lot (COGS drops, stock grows), `restock = 0` scraps it (COGS stays, stock unchanged). Two returns are added on top of the assignment's tables as decision 7.
- Reporting SQL, automated tests, phases, risks, open questions (`docs/PLAN.md` §10–§15).
- Toolchain: pinned current stable versions (decision 10), API tested through `app.request()` without a server; UI built from Tailwind CSS 4 and shadcn/ui primitives (decision 11); server state via TanStack Query 5 over `hc` (decision 12); considered-and-rejected options are listed in `docs/PLAN.md` §9.

## Run

```
bun install
bun run seed        # load fixtures into data/expim.db
bun run dev         # API :3000 + Vite :5173 (proxy /api) -> http://localhost:5173
bun run dev:api     # backend only, :3000 (bun --watch)
bun run dev:web     # frontend only, :5173
bun run build       # vite build -> web/dist
bun run start       # Bun.serve serves web/dist and /api on :3000
bun test
bun run check       # types + lint + tests (coverage)
```

`~/.bun/bin/bun` (bun 1.4.4) is not on the default PATH in this environment.

## Scope boundaries

In scope: the prototype above on the test dataset from the assignment, with simulated marketplace API responses.
Out of scope: real marketplace accounts, auth and roles, taxes and overhead costs, payout reconciliation, multi-user work, mobile layout.

## Documents

- [`docs/TZ.md`](docs/TZ.md) — the original assignment text, as received.
- [`docs/PLAN.md`](docs/PLAN.md) — plan-spec (authoritative), including the decision table in §14.
- `docs/ANSWERS-3.md` — planned answers to assignment part 3.
- [`AGENTS.md`](AGENTS.md) — how to work in this repository: map, commands, conventions, invariants, boundaries.

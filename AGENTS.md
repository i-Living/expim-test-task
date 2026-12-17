# AGENTS.md

Working rules for this repository. The authoritative specification is [`docs/PLAN.md`](docs/PLAN.md) (Russian); if this file disagrees with it, the plan wins and this file is corrected in the same change.

## Repository map

- `docs/TZ.md` — the original assignment text (source of truth for requirements).
- `docs/PLAN.md` — plan-spec: architecture, data model, metrics, FIFO and return rules, phases, risks, decisions.
- `docs/ANSWERS-3.md` — answers to assignment part 3 (written in phase 5).
- `docs/ANSWERS.md` — combined list of answers to every question and requirement in `docs/TZ.md`.
- `.agents/plans/start-prompt.md` — start prompt for an implementation agent (English).
- `.gitignore` — excludes `node_modules/`, `data/`, `web/dist/`, `.env*`.
- `src/db/` — schema, SQLite client, migrations.
- `src/domain/` — pure logic: money, FIFO allocation, returns, recalculation, metrics, period, plus record creation helpers (`records.ts`, `errors.ts`, `types.ts`).
- `src/connectors/` — connector contract and mock connectors reading `fixtures/`.
- `src/api/` — HTTP endpoints: Hono 5 app in `routes.ts` (`app.fetch` in `Bun.serve`, port 3000; zod validation, `hono/logger`, JSON errors via `onError`), static `web/dist` via `Bun.file`.
- `web/` — Vite 8 + React 19.3 + TypeScript with Tailwind CSS 4 + shadcn/ui (Base UI, base `base`) + TanStack Query 5, bilingual (RU / EN) via `web/src/i18n.ts`; `components.json`, primitives in `web/src/components/ui/`, `cn` from the `cn` package re-exported by `web/src/lib/utils.ts`.
- `sql/` — reporting queries executed by the application code.
- `fixtures/` — test dataset in marketplace response shape, plus the two returns from decision 7 and `fixtures/receipts.json` (internal purchase documents, not a marketplace API).
- `tests/` — business-logic and API tests (`app.request()`) on in-memory SQLite.

## Git workflow (gitflow, decision 13)

- Remote `origin` = https://github.com/i-Living/expim-test-task ; `main` is always green and changes reach it only through a PR.
- Branch from `main`: `feature/<phase-or-task>` (e.g. `feature/phase-1-core`) or `fix/<slug>`; no `develop` or release branches in this prototype.
- PRs only from a working branch into `main` (never branch → branch): `gh pr create --base main`; the body lists what changed and the real output of `bun run check`; squash merge; delete the branch after merge.
- Commits: Conventional Commits in English (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`); `--no-verify` is forbidden — a failing hook is reported and the owner is asked.
- Never commit `node_modules/`, `data/` (SQLite database), `web/dist/`, `.env*` — see `.gitignore`.

## Commands

Status: phases 1–6 closed — every command below works (`dev` starts API + Vite, `build` produces `web/dist`, `start` serves it on `:3000`); clean-run facts are in `docs/PLAN.md` §12.

```
bun install
bun test           # 9+ tests, in-memory SQLite (API via app.request())
bun run seed       # load fixtures into data/expim.db
bun run dev        # API :3000 + Vite :5173 (proxy /api) -> http://localhost:5173
bun run dev:api    # backend only, :3000 (bun --watch)
bun run dev:web    # frontend only, :5173
bun run build      # vite build -> web/dist
bun run start      # Bun.serve serves web/dist and /api on :3000
bun run check      # tsc --noEmit + biome check + bun test --coverage
```

`bun` lives at `~/.bun/bin/bun` (1.4.4) and is not on the default PATH.

## Agent skills

The official `hono` skill (from `honojs/skills`) is installed in the Hermes dev profile under `build/hono` — use it when writing or debugging Hono code. It documents the Hono API and recommends Hono CLI (`@hono/cli`) for inspecting routes and sending requests; the project does not depend on `@hono/cli` — API tests use `app.request()` inside `bun test`, and adding the CLI needs approval (see Boundaries).

## Conventions

- Functional TypeScript, no classes, plain universal names.
- Money is stored as integer rubles in columns suffixed `_rub`; never `FLOAT`, never kopecks (decision 4 — kopecks are a migration, not an option).
- Dates are `DATE` strings `YYYY-MM-DD`; the assignment's dates are December 2026.
- Margin is `profit / revenue`; zero revenue yields `null`, never `0` or `NaN`. Compare money in rubles, percentages only for display.
- Returns: `restock = 1` puts the units back into the original lot(s) (`return_item_lots`, one row per lot, reverse allocation order) and reduces the allocation; `restock = 0` scraps it — COGS stays, stock does not grow, `scrapped_qty` shows it. `fee_refund_rub` reduces the sale's expenses. Recalculation replays events in date order (sales at `sold_at`, restock returns at `returned_at`; on the same date sales first) so a returned unit is available to sales dated on or after `returned_at`. Validation: total returned qty per sale item <= sold qty, `returned_at` >= `sold_at`, restock qty <= allocated qty; violations -> 400.
- Remove superseded code in the same change; no dead alternatives left behind.
- Prompts and code comments in English; user-facing UI text in Russian and English; `docs/PLAN.md` and `README.md` in Russian.
- HTTP layer: Hono 5 (`hono@^5.0.3`, ESM-only — `moduleResolution: "bundler"`) app in `src/api/routes.ts` (`new Hono()`, exports `AppType`) served through `app.fetch` in `Bun.serve`; static files via `Bun.file` (no `@hono/bun` adapter); zod 4 validates report queries (`reportQuerySchema`: `from`, `to`, optional `marketplace`) and POST bodies via `@hono/zod-validator` — invalid input -> 400, unknown reference id / missing sale -> 404; `hono/logger` + `app.onError` return one JSON error shape; `web/src/api.ts` calls the API through `hc<AppType>` from `hono/client`.
- UI: Tailwind CSS 4 via `@tailwindcss/vite` (CSS-first: `@import "tailwindcss"` + `@theme` tokens in `web/src/index.css`); shadcn/ui primitives live in `web/src/components/ui/` and are added with the `shadcn` CLI, not imported as a runtime UI kit; `components.json` uses base `base` (Base UI) — do not switch to `ui-sdk` (UI SDK is beta), `radix` or `aria`; use `cn` from the `cn` package (re-exported by `web/src/lib/utils.ts`). Loading/error/empty states, KPI click, form fields and block-to-API mapping are specified in `docs/PLAN.md` §9.
- Data fetching: TanStack Query 5 over the typed `hc` client — `QueryClientProvider` in `web/src/main.tsx`, `useQuery` keyed by (endpoint, period, marketplace), `useMutation` for POST; invalidate the whole cache after any mutation (recalculation changes every report).
- Versions (pinned in `package.json`, decisions 10–12): Bun 1.4.4, Hono 5.0.3, zod 4.6, Vite 8 (Rolldown), React 19.3, Tailwind CSS 4, TanStack Query 5, Biome 2.6. Do not add ORM, tRPC, React Compiler, a runtime UI kit, ESLint/Prettier, Husky/CI — decided against in `docs/PLAN.md` §9.
- SQLite: `PRAGMA foreign_keys = ON` always, `journal_mode = WAL` for the file database; tests run on in-memory SQLite; API tests call the Hono app via `app.request()` without starting a server.

## Invariants (do not break)

1. Lots are ordered by `(received_at, receipt_item.id)`; sales by `(sold_at, sale_item.id)`. FIFO writes `sale_item_allocations`, which is the only source of COGS. Allocations with zero quantity are not stored.
2. Any mutation of facts (receipt, sale, return) triggers a full deterministic recalculation of allocations and stock inside one transaction.
3. Facts are append/upsert by `(source, external_id)`; projections (`sale_item_allocations`) are recomputable and never hand-edited.
4. Raw marketplace payloads stay in `raw_payloads` — normalized facts must be reproducible from them.
5. Insufficient stock does not block an operation: it sets `shortfall_qty` and is flagged in the UI.
6. Allocations are recomputed, not patched: a backdated receipt changes earlier sales' COGS; a restock return lowers the original sale's COGS and raises the lot's remaining quantity.
7. Reporting queries live in `sql/` and are executed by the code; a number on screen must be traceable to sales rows.
8. Reference numbers from `docs/PLAN.md` §3 (with returns: 4 200 / 3 000 / 1 020 / 180 ₽, margin 4,29 %, stock 3 800 ₽; without returns: 6 900 / 4 000 / 1 290 / 1 610 ₽) stay green in `bun test`.

## Boundaries

- Always: run `bun test` after logic changes; keep `docs/PLAN.md` in sync with decisions; keep the reference numbers above green.
- Ask first: schema changes, adding a dependency, changing phase order or scope, reopening a decision in `docs/PLAN.md` §14.
- Never: store money as float or fraction, compute FIFO ad hoc in a query instead of allocation rows, commit the SQLite database file, invent numbers in docs that no run produced.

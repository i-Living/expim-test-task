# Start prompt — EXPIM prototype

You are implementing the EXPIM management-analytics prototype in the repository root (GitHub: `i-Living/expim-test-task`).

## Read first

1. `AGENTS.md` — working rules, commands, conventions, invariants, boundaries.
2. `docs/PLAN.md` — the authoritative plan-spec (Russian). Follow it literally; if `AGENTS.md` or `README.md` disagrees, `docs/PLAN.md` wins and the disagreement is fixed in the same change.
3. `docs/TZ.md` — the original assignment (source of truth for requirements).

## Ground rules

- Follow `docs/PLAN.md` §12 phases in order: phase 1 → 2 → 3 → 4 → 5 → 6. Start with phase 1; do not jump to the UI before phase 1 tests are green.
- Stack is fixed (decisions 1, 9–12): Bun 1.4.4 at `~/.bun/bin/bun` (not on PATH; `export PATH="$HOME/.bun/bin:$PATH"`), `bun:sqlite`, Hono 5 (`hono@^5.0.3`, ESM-only, `moduleResolution: "bundler"`), zod 4 with `@hono/zod-validator`, Vite 8 (Rolldown), React 19.3 + TypeScript, Tailwind CSS 4 (`@tailwindcss/vite`) + shadcn/ui base `base` (Base UI), TanStack Query 5, Biome 2.6.
- Do NOT add: ORM, tRPC/oRPC, React Compiler, a runtime UI kit, Tailwind alternatives, ESLint/Prettier, Husky/CI, Hono CLI — see `docs/PLAN.md` §9 "Сознательно не берём".
- Work by gitflow (decision 13, `docs/PLAN.md` §9): before coding create a `feature/<phase-or-task>` branch from `main`; Conventional Commits in English; never push directly to `main`; open a PR from your branch into `main` only (`gh pr create --base main`) and put the real `bun run check` output in the PR body; `--no-verify` is forbidden. Never commit `node_modules/`, `data/`, `web/dist/`, `.env*` (already in `.gitignore`).
- Money is integer rubles (`_rub` columns), never floats/kopecks; margin `profit / revenue` is `null` on zero revenue; dates are `YYYY-MM-DD` strings (December 2026).
- FIFO and return rules are invariants in `AGENTS.md` + `docs/PLAN.md` §3: allocations live in `sale_item_allocations`; any mutation triggers a full deterministic recalculation inside one transaction; recalculation is a chronological replay (sales by `sold_at`, restock returns by `returned_at`, sales before returns on the same date); `restock = 1` returns units to the original lots via `return_item_lots` (reverse allocation order), `restock = 0` scraps them.
- Reference numbers in `docs/PLAN.md` §3 must stay green in `bun test`:
  - with returns: revenue 4 200 ₽, COGS 3 000 ₽, expenses 1 020 ₽, profit 180 ₽, margin 4,29 %, stock 3 800 ₽;
  - without returns (before importing returns): 6 900 / 4 000 / 1 290 / 1 610 ₽, margin 23,33 %.
- Functional TypeScript, no classes, universal names; code and comments in English; UI text in Russian and English via `web/src/i18n.ts`; `docs/PLAN.md` in Russian.
- When writing Hono code, load the `hono` skill.
- Ask before: changing the schema beyond `docs/PLAN.md` §6, adding any dependency not listed in `docs/PLAN.md` §9/§14, changing phase order or scope, reopening a decision in §14.

## Phase 1 scope (start here)

Build per `docs/PLAN.md` §6, §9, §11:

- `package.json` (scripts from §9: `seed`, `dev`, `dev:api`, `dev:web`, `build`, `start`, `test`, `check`), `tsconfig.json`, `biome.json`.
- `src/db/schema.sql` (all tables from §6 incl. `return_item_lots`), `src/db/client.ts` (`PRAGMA foreign_keys = ON`, WAL for the file DB, in-memory for tests), `src/db/migrate.ts`.
- `fixtures/ozon/*.json`, `fixtures/wb/*.json` in marketplace-response shape, including the two returns from decision 7 (08.12 WB restock, 09.12 Ozon scrap).
- `src/domain/`: `money.ts`, `fifo.ts`, `recalc.ts`, `metrics.ts`, `period.ts` (plus returns logic).
- `src/connectors/mock.ts`, `src/connectors/normalize.ts` (`fetchPeriod(kind, from, to)`, raw payloads in `raw_payloads`, idempotency by `(source, external_id)` + `content_hash`), `src/seed.ts`.
- `sql/profit_by_sale.sql`, `sql/stock.sql`, `sql/expenses_by_marketplace.sql` exactly as in §10.
- Tests (`bun:test`, in-memory SQLite, fixtures loaded through the normal import path): `fifo.test.ts` (2), `returns.test.ts` (2), `recalc.test.ts` (2), `import.test.ts` (1), `metrics.test.ts` (1) — 8 business-logic tests, expectations exactly as in §11.

Gate for phase 1: `bun test` shows 8 passing tests (including both reference-number sets, backdated receipt and shortfall cases), then mark phase 1 closed in `docs/PLAN.md` §12 with the actual command output.

## Then continue

Proceed with phases 2–6 from `docs/PLAN.md` §12 in order (API + `api.test.ts` via `app.request()`; UI; re-import; `docs/ANSWERS-3.md`; clean run), verifying each phase with the listed commands and `/api` endpoints.

## Reporting

- After each phase: report what was created, the exact commands run and their real output, and any deviation from the plan (with its reason).
- Never fabricate results or numbers; if something fails, report the failure and the fix.
- Keep `docs/PLAN.md`, `AGENTS.md`, `README.md` in sync with what actually exists.

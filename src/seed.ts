import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { importFixtures } from './connectors/normalize'
import { openDb } from './db/client'
import { migrate } from './db/migrate'
import { getSummary } from './domain/metrics'
import { DEFAULT_PERIOD } from './domain/period'

const dbPath = process.env.EXPIM_DB ?? join(import.meta.dir, '../data/expim.db')

for (const suffix of ['', '-wal', '-shm']) rmSync(`${dbPath}${suffix}`, { force: true })

const db = openDb(dbPath)
migrate(db)
const stats = importFixtures(db)
const summary = getSummary(db, { ...DEFAULT_PERIOD })

console.log(
  `seeded ${dbPath}: inserted ${stats.inserted} documents (updated ${stats.updated}, unchanged ${stats.unchanged})`,
)
console.log(
  `summary 2026-12: revenue ${summary.revenue_rub} RUB, cogs ${summary.cogs_rub} RUB, expenses ${summary.expenses_rub} RUB, profit ${summary.profit_rub} RUB, stock ${summary.stock_value_rub} RUB`,
)
db.close()

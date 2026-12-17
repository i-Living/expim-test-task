import type { Database } from 'bun:sqlite'
import { type ImportOptions, importFixtures } from '../src/connectors/normalize'
import { openDb } from '../src/db/client'
import { migrate } from '../src/db/migrate'

export const createTestDb = (importOptions: ImportOptions | false = {}): Database => {
  const db = openDb(':memory:')
  migrate(db)
  if (importOptions !== false) importFixtures(db, importOptions)
  return db
}

export const countRows = (db: Database, table: string): number =>
  (db.query(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number }).count

import type { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const schemaPath = join(import.meta.dir, 'schema.sql')

export const migrate = (db: Database): void => {
  db.exec(readFileSync(schemaPath, 'utf8'))
  db.exec(`
    INSERT OR IGNORE INTO marketplaces (code, name) VALUES ('ozon', 'Ozon'), ('wb', 'Wildberries');
  `)
}

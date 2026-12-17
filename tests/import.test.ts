import { expect, test } from 'bun:test'
import { importFixtures } from '../src/connectors/normalize'
import { getSummary } from '../src/domain/metrics'
import { DEFAULT_PERIOD } from '../src/domain/period'
import { countRows, createTestDb } from './helpers'

test('повторный импорт', () => {
  const db = createTestDb()
  const tables = [
    'receipts',
    'receipt_items',
    'sales',
    'sale_items',
    'sale_item_allocations',
    'expenses',
    'returns',
    'return_items',
    'return_item_lots',
    'raw_payloads',
  ]
  const countsBefore = Object.fromEntries(tables.map((table) => [table, countRows(db, table)]))
  const summaryBefore = getSummary(db, { ...DEFAULT_PERIOD })

  const stats = importFixtures(db)

  expect(stats.inserted).toBe(0)
  expect(stats.updated).toBe(0)
  expect(stats.unchanged).toBeGreaterThan(0)
  const countsAfter = Object.fromEntries(tables.map((table) => [table, countRows(db, table)]))
  expect(countsAfter).toEqual(countsBefore)
  expect(getSummary(db, { ...DEFAULT_PERIOD })).toEqual(summaryBefore)
})

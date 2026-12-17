import { expect, test } from 'bun:test'
import { getSales } from '../src/domain/metrics'
import { marginOf } from '../src/domain/money'
import { DEFAULT_PERIOD } from '../src/domain/period'
import { createTestDb } from './helpers'

test('нулевая выручка', () => {
  const db = createTestDb()
  const returned = getSales(db, { ...DEFAULT_PERIOD }).find((sale) => sale.sold_at === '2026-12-06')
  expect(returned?.revenue_rub).toBe(0)
  expect(returned?.margin).toBeNull()
  expect(marginOf(0, 0)).toBeNull()
  expect(marginOf(-150, 0)).toBeNull()
  expect(Number.isNaN(returned?.margin)).toBe(false)
  expect(returned?.margin).not.toBe(0)
})

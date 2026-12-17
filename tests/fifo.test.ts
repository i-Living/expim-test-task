import { describe, expect, test } from 'bun:test'
import { getSales, getSummary } from '../src/domain/metrics'
import { toBasisPoints } from '../src/domain/money'
import { DEFAULT_PERIOD } from '../src/domain/period'
import { createTestDb } from './helpers'

describe('fifo', () => {
  test('распределение по тестовым данным', () => {
    const db = createTestDb({ returns: false })
    const sales = getSales(db, { ...DEFAULT_PERIOD })
    expect(sales.map((sale) => sale.cogs_rub)).toEqual([1800, 1000, 1200])

    const summary = getSummary(db, { ...DEFAULT_PERIOD })
    expect(summary.revenue_rub).toBe(6900)
    expect(summary.cogs_rub).toBe(4000)
    expect(summary.expenses_rub).toBe(1290)
    expect(summary.profit_rub).toBe(1610)
    expect(toBasisPoints(summary.margin)).toBe(2333)
  })

  test('эталон с возвратами', () => {
    const db = createTestDb()
    const summary = getSummary(db, { ...DEFAULT_PERIOD })
    expect(summary.revenue_rub).toBe(4200)
    expect(summary.cogs_rub).toBe(3000)
    expect(summary.expenses_rub).toBe(1020)
    expect(summary.profit_rub).toBe(180)
    expect(toBasisPoints(summary.margin)).toBe(429)
    expect(summary.stock_value_rub).toBe(3800)
  })
})

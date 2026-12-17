import { describe, expect, test } from 'bun:test'
import { getReturns, getSales, getSummary } from '../src/domain/metrics'
import { DEFAULT_PERIOD } from '../src/domain/period'
import { createReturn } from '../src/domain/returns'
import { createTestDb } from './helpers'

describe('returns', () => {
  test('возврат в партию', () => {
    const db = createTestDb({ returns: false })
    const before = getSales(db, { ...DEFAULT_PERIOD }).find((sale) => sale.sold_at === '2026-12-06')
    expect(before).toBeDefined()
    expect(before?.revenue_rub).toBe(1500)
    expect(before?.cogs_rub).toBe(1000)
    expect(before?.expenses_rub).toBe(300)

    const stockQtyBefore = getSummary(db, { ...DEFAULT_PERIOD }).stock_qty

    createReturn(db, {
      source: 'manual',
      external_doc_id: 'test-restock',
      returned_at: '2026-12-08',
      sale_item_id: before?.sale_item_id ?? 0,
      qty: 1,
      refund_rub: 1500,
      fee_refund_rub: 150,
      restock: 1,
    })

    const after = getSales(db, { ...DEFAULT_PERIOD }).find((sale) => sale.sale_item_id === before?.sale_item_id)
    expect(after?.revenue_rub).toBe(0)
    expect(after?.cogs_rub).toBe(0)
    expect(after?.expenses_rub).toBe(150)
    expect(after?.profit_rub).toBe(-150)
    expect(after?.margin).toBeNull()

    const restocked = getReturns(db).find((row) => row.external_doc_id === 'test-restock')
    expect(restocked?.restock).toBe(1)
    expect(restocked?.lots.map((lot) => [lot.received_at, lot.qty])).toEqual([['2026-12-03', 1]])
    expect(getSummary(db, { ...DEFAULT_PERIOD }).stock_qty).toBe(stockQtyBefore + 1)
  })

  test('возврат в брак', () => {
    const db = createTestDb({ returns: false })
    const before = getSales(db, { ...DEFAULT_PERIOD }).find((sale) => sale.sold_at === '2026-12-07')
    expect(before).toBeDefined()
    expect(before?.revenue_rub).toBe(2400)
    expect(before?.cogs_rub).toBe(1200)
    expect(before?.expenses_rub).toBe(440)
    const stockValueBefore = getSummary(db, { ...DEFAULT_PERIOD }).stock_value_rub

    createReturn(db, {
      source: 'manual',
      external_doc_id: 'test-scrap',
      returned_at: '2026-12-09',
      sale_item_id: before?.sale_item_id ?? 0,
      qty: 1,
      refund_rub: 1200,
      fee_refund_rub: 120,
      restock: 0,
    })

    const after = getSales(db, { ...DEFAULT_PERIOD }).find((sale) => sale.sale_item_id === before?.sale_item_id)
    expect(after?.revenue_rub).toBe(1200)
    expect(after?.cogs_rub).toBe(1200)
    expect(after?.expenses_rub).toBe(320)
    expect(after?.profit_rub).toBe(-320)
    expect(after?.scrapped_qty).toBe(1)
    expect(getSummary(db, { ...DEFAULT_PERIOD }).stock_value_rub).toBe(stockValueBefore)
  })
})

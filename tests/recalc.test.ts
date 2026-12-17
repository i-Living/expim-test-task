import { describe, expect, test } from 'bun:test'
import { getSaleDetail, getSales } from '../src/domain/metrics'
import { DEFAULT_PERIOD } from '../src/domain/period'
import { createReceipt, createSale } from '../src/domain/records'
import { createTestDb } from './helpers'

describe('recalc', () => {
  test('поступление задним числом', () => {
    const db = createTestDb()
    const productA = db.query("SELECT id FROM products WHERE sku = 'SKU-A'").get() as { id: number }
    const sale = getSales(db, { ...DEFAULT_PERIOD }).find((row) => row.sold_at === '2026-12-05')
    expect(sale).toBeDefined()
    expect(getSaleDetail(db, sale?.sale_item_id ?? 0).totals.cogs_rub).toBe(1800)

    createReceipt(db, {
      received_at: '2026-12-02',
      product_id: productA.id,
      qty: 1,
      unit_cost_rub: 500,
    })

    const detail = getSaleDetail(db, sale?.sale_item_id ?? 0)
    expect(detail.totals.cogs_rub).toBe(1300)
    expect(detail.allocations.map((allocation) => [allocation.qty, allocation.unit_cost_rub])).toEqual([
      [1, 800],
      [1, 500],
    ])
  })

  test('продажа без остатка', () => {
    const db = createTestDb(false)
    const product = db.query("INSERT INTO products (sku, name) VALUES ('SKU-B', 'Набор носков, 3 пары')").run()
    const productId = Number(product.lastInsertRowid)
    createReceipt(db, { received_at: '2026-12-04', product_id: productId, qty: 5, unit_cost_rub: 600 })

    createSale(db, {
      sold_at: '2026-12-08',
      marketplace: 'ozon',
      product_id: productId,
      qty: 6,
      unit_price_rub: 1200,
    })

    const sale = getSales(db, { ...DEFAULT_PERIOD }).find((row) => row.sku === 'SKU-B')
    expect(sale?.shortfall_qty).toBe(1)
    expect(sale?.cogs_rub).toBe(3000)
  })
})

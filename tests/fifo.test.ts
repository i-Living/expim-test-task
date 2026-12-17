import type { Database } from 'bun:sqlite'
import { describe, expect, test } from 'bun:test'
import { getSales, getSummary } from '../src/domain/metrics'
import { toBasisPoints } from '../src/domain/money'
import { DEFAULT_PERIOD } from '../src/domain/period'
import { createReceipt, createSale } from '../src/domain/records'
import { createReturn } from '../src/domain/returns'
import { createTestDb } from './helpers'

const insertProduct = (db: Database, sku: string, name: string): number =>
  Number(db.query('INSERT INTO products (sku, name) VALUES (?, ?)').run(sku, name).lastInsertRowid)

const saleItemIdOf = (db: Database, saleId: number, productId: number): number =>
  (
    db.query('SELECT id FROM sale_items WHERE sale_id = ? AND product_id = ?').get(saleId, productId) as {
      id: number
    }
  ).id

const addExpenses = (
  db: Database,
  saleItemId: number,
  productId: number,
  marketplace: string,
  amounts: { commission: number; logistics: number; advertising: number },
): void => {
  const marketplaceRow = db.query('SELECT id FROM marketplaces WHERE code = ?').get(marketplace) as { id: number }
  for (const [kind, amount] of Object.entries(amounts)) {
    db.query(
      `INSERT INTO expenses (source, external_doc_id, marketplace_id, product_id, sale_item_id, kind, amount_rub, period_from, period_to)
       VALUES ('test', ?, ?, ?, ?, ?, ?, '2026-12-01', '2026-12-31')`,
    ).run(`test:${saleItemId}:${kind}`, marketplaceRow.id, productId, saleItemId, kind, amount)
  }
}

const createTzReferenceDb = (withReturns: boolean): Database => {
  const db = createTestDb(false)
  const productA = insertProduct(db, 'SKU-A', 'Товар А')
  const productB = insertProduct(db, 'SKU-B', 'Товар Б')

  createReceipt(db, { received_at: '2026-12-01', product_id: productA, qty: 1, unit_cost_rub: 800 })
  createReceipt(db, { received_at: '2026-12-03', product_id: productA, qty: 3, unit_cost_rub: 1000 })
  createReceipt(db, { received_at: '2026-12-04', product_id: productB, qty: 5, unit_cost_rub: 600 })

  const ozonSaleA = createSale(db, {
    sold_at: '2026-12-05',
    marketplace: 'ozon',
    product_id: productA,
    qty: 2,
    unit_price_rub: 1500,
  }).id
  const wbSaleA = createSale(db, {
    sold_at: '2026-12-06',
    marketplace: 'wb',
    product_id: productA,
    qty: 1,
    unit_price_rub: 1500,
  }).id
  const ozonSaleB = createSale(db, {
    sold_at: '2026-12-07',
    marketplace: 'ozon',
    product_id: productB,
    qty: 2,
    unit_price_rub: 1200,
  }).id

  const ozonSaleItemA = saleItemIdOf(db, ozonSaleA, productA)
  const wbSaleItemA = saleItemIdOf(db, wbSaleA, productA)
  const ozonSaleItemB = saleItemIdOf(db, ozonSaleB, productB)
  addExpenses(db, ozonSaleItemA, productA, 'ozon', { commission: 300, logistics: 100, advertising: 150 })
  addExpenses(db, wbSaleItemA, productA, 'wb', { commission: 150, logistics: 50, advertising: 100 })
  addExpenses(db, ozonSaleItemB, productB, 'ozon', { commission: 240, logistics: 120, advertising: 80 })

  if (withReturns) {
    createReturn(db, {
      source: 'test',
      external_doc_id: 'test:return-restock',
      returned_at: '2026-12-08',
      sale_item_id: wbSaleItemA,
      qty: 1,
      refund_rub: 1500,
      fee_refund_rub: 150,
      restock: 1,
    })
    createReturn(db, {
      source: 'test',
      external_doc_id: 'test:return-scrap',
      returned_at: '2026-12-09',
      sale_item_id: ozonSaleItemB,
      qty: 1,
      refund_rub: 1200,
      fee_refund_rub: 120,
      restock: 0,
    })
  }
  return db
}

describe('fifo', () => {
  test('эталон ТЗ без возвратов', () => {
    const db = createTzReferenceDb(false)
    const sales = getSales(db, { ...DEFAULT_PERIOD })
    expect(sales.map((sale) => sale.cogs_rub)).toEqual([1800, 1000, 1200])

    const summary = getSummary(db, { ...DEFAULT_PERIOD })
    expect(summary.revenue_rub).toBe(6900)
    expect(summary.cogs_rub).toBe(4000)
    expect(summary.expenses_rub).toBe(1290)
    expect(summary.profit_rub).toBe(1610)
    expect(toBasisPoints(summary.margin)).toBe(2333)
  })

  test('эталон ТЗ с возвратами', () => {
    const db = createTzReferenceDb(true)
    const summary = getSummary(db, { ...DEFAULT_PERIOD })
    expect(summary.revenue_rub).toBe(4200)
    expect(summary.cogs_rub).toBe(3000)
    expect(summary.expenses_rub).toBe(1020)
    expect(summary.profit_rub).toBe(180)
    expect(toBasisPoints(summary.margin)).toBe(429)
    expect(summary.stock_value_rub).toBe(3800)
  })
})

import { describe, expect, test } from 'bun:test'
import { createApp } from '../src/api/routes'
import { getReceipts, getSales, type SummaryResponse } from '../src/domain/metrics'
import { countRows, createTestDb } from './helpers'

const query = 'from=2026-12-01&to=2026-12-31'

const summaryOf = async (app: ReturnType<typeof createApp>): Promise<SummaryResponse> =>
  (await (await app.request(`/api/summary?${query}`)).json()) as SummaryResponse

const sendJson = (app: ReturnType<typeof createApp>, path: string, body: unknown) =>
  app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

describe('delete operations', () => {
  test('ручные операции: удаление возвращает исходные показатели', async () => {
    const db = createTestDb()
    const app = createApp(db)
    const baseline = await summaryOf(app)
    const product = db.query("SELECT id FROM products WHERE sku = 'SKU-A'").get() as { id: number }

    const receiptRes = await sendJson(app, '/api/receipts', {
      received_at: '2026-12-31',
      product_id: product.id,
      qty: 1,
      unit_cost_rub: 500,
    })
    expect(receiptRes.status).toBe(201)
    const receipt = (await receiptRes.json()) as { id: number }
    expect((await summaryOf(app)).stock_value_rub).toBe(baseline.stock_value_rub + 500)

    const deleteReceiptRes = await app.request(`/api/receipts/${receipt.id}`, { method: 'DELETE' })
    expect(deleteReceiptRes.status).toBe(204)
    expect(await summaryOf(app)).toEqual(baseline)

    const saleRes = await sendJson(app, '/api/sales', {
      sold_at: '2026-12-31',
      marketplace: 'ozon',
      product_id: product.id,
      qty: 1,
      unit_price_rub: 2000,
    })
    expect(saleRes.status).toBe(201)
    const sale = (await saleRes.json()) as { id: number }
    const saleItem = db.query('SELECT id FROM sale_items WHERE sale_id = ?').get(sale.id) as { id: number }
    const afterSale = await summaryOf(app)
    expect(afterSale.revenue_rub).toBe(baseline.revenue_rub + 2000)
    expect(getSales(db, { from: '2026-12-01', to: '2026-12-31' }).some((row) => row.sale_item_id === saleItem.id)).toBe(
      true,
    )

    const deleteSaleRes = await app.request(`/api/sales/${saleItem.id}`, { method: 'DELETE' })
    expect(deleteSaleRes.status).toBe(204)
    expect(await summaryOf(app)).toEqual(baseline)

    const saleLine = getSales(db, { from: '2026-12-01', to: '2026-12-31' }).find((row) => row.available_qty > 0)
    expect(saleLine).toBeDefined()
    const returnRes = await sendJson(app, '/api/returns', {
      returned_at: saleLine?.sold_at,
      sale_item_id: saleLine?.sale_item_id,
      qty: 1,
      refund_rub: 1500,
      fee_refund_rub: 150,
      restock: 1,
    })
    expect(returnRes.status).toBe(201)
    const createdReturn = (await returnRes.json()) as { id: number }
    expect(await summaryOf(app)).not.toEqual(baseline)

    const deleteReturnRes = await app.request(`/api/returns/${createdReturn.id}`, { method: 'DELETE' })
    expect(deleteReturnRes.status).toBe(204)
    expect(await summaryOf(app)).toEqual(baseline)
  })

  test('удаление продажи убирает связанные возвраты и расходы', async () => {
    const db = createTestDb()
    const app = createApp(db)
    const baseline = await summaryOf(app)
    const target = db
      .query(
        `SELECT r.sale_id AS sale_id, ri.sale_item_id AS sale_item_id
         FROM returns r
         JOIN return_items ri ON ri.return_id = r.id
         ORDER BY r.id
         LIMIT 1`,
      )
      .get() as { sale_id: number; sale_item_id: number }
    const salesBefore = countRows(db, 'sales')

    const res = await app.request(`/api/sales/${target.sale_item_id}`, { method: 'DELETE' })
    expect(res.status).toBe(204)
    expect(countRows(db, 'sales')).toBe(salesBefore - 1)
    expect(db.query('SELECT id FROM returns WHERE sale_id = ?').all(target.sale_id)).toEqual([])
    expect(
      (
        db.query('SELECT COUNT(*) AS count FROM expenses WHERE sale_item_id = ?').get(target.sale_item_id) as {
          count: number
        }
      ).count,
    ).toBe(0)
    expect(db.query('PRAGMA foreign_key_check').all()).toEqual([])
    expect((await summaryOf(app)).revenue_rub).toBeLessThan(baseline.revenue_rub)
  })

  test('удаление поступления убирает списания и ссылки возвратов на партии', async () => {
    const db = createTestDb()
    const app = createApp(db)
    const baseline = await summaryOf(app)
    const lot = db
      .query(
        `SELECT ri.receipt_id AS receipt_id
         FROM return_item_lots ril
         JOIN receipt_items ri ON ri.id = ril.receipt_item_id
         LIMIT 1`,
      )
      .get() as { receipt_id: number }
    const returnsBefore = countRows(db, 'returns')

    const res = await app.request(`/api/receipts/${lot.receipt_id}`, { method: 'DELETE' })
    expect(res.status).toBe(204)
    expect(getReceipts(db).some((receipt) => receipt.id === lot.receipt_id)).toBe(false)
    expect(countRows(db, 'returns')).toBe(returnsBefore)
    expect(db.query('PRAGMA foreign_key_check').all()).toEqual([])
    expect(await summaryOf(app)).not.toEqual(baseline)
  })

  test('невалидные и отсутствующие id', async () => {
    const db = createTestDb(false)
    const app = createApp(db)

    for (const path of ['/api/receipts/abc', '/api/sales/abc', '/api/returns/abc']) {
      const res = await app.request(path, { method: 'DELETE' })
      expect(res.status).toBe(400)
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe('validation_error')
    }
    for (const path of ['/api/receipts/99999', '/api/sales/99999', '/api/returns/99999']) {
      const res = await app.request(path, { method: 'DELETE' })
      expect(res.status).toBe(404)
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe('not_found')
    }
  })
})

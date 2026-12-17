import { describe, expect, test } from 'bun:test'
import { createApp } from '../src/api/routes'
import { toBasisPoints } from '../src/domain/money'
import { createTestDb } from './helpers'

const query = 'from=2026-12-01&to=2026-12-31'

describe('api', () => {
  test('эндпоинты и валидация', async () => {
    const db = createTestDb()
    const app = createApp(db)

    const summaryRes = await app.request(`/api/summary?${query}`)
    expect(summaryRes.status).toBe(200)
    const summary = (await summaryRes.json()) as {
      revenue_rub: number
      cogs_rub: number
      expenses_rub: number
      profit_rub: number
      margin: number | null
      stock_value_rub: number
    }
    expect(summary.revenue_rub).toBe(1615500)
    expect(summary.cogs_rub).toBe(942400)
    expect(summary.expenses_rub).toBe(476336)
    expect(summary.profit_rub).toBe(196764)
    expect(toBasisPoints(summary.margin)).toBe(1218)
    expect(summary.stock_value_rub).toBe(159850)

    const reimportRes = await app.request('/api/import/fixtures', { method: 'POST' })
    expect(reimportRes.status).toBe(200)
    const reimport = (await reimportRes.json()) as { inserted: number; updated: number; unchanged: number }
    expect(reimport).toEqual({ inserted: 0, updated: 0, unchanged: 2531 })
    const summaryAfterReimport = (await (await app.request(`/api/summary?${query}`)).json()) as unknown
    expect(summaryAfterReimport).toEqual(summary)

    const badDateRes = await app.request('/api/summary?from=2026-13-40&to=2026-12-31')
    expect(badDateRes.status).toBe(400)
    const badDate = (await badDateRes.json()) as { error: { code: string; message: string } }
    expect(badDate.error.code).toBe('validation_error')
    expect(badDate.error.message).toContain('from')

    const badPeriodRes = await app.request('/api/summary?from=2026-12-31&to=2026-12-01')
    expect(badPeriodRes.status).toBe(400)

    const unknownMarketplaceRes = await app.request(`/api/summary?${query}&marketplace=yandex`)
    expect(unknownMarketplaceRes.status).toBe(400)

    db.query("INSERT INTO products (sku, name) VALUES ('SKU-Z', 'Товар без продаж')").run()

    const productsRes = await app.request(`/api/products?${query}`)
    expect(productsRes.status).toBe(200)
    const products = (await productsRes.json()) as {
      name: string
      revenue_rub: number
      margin: number | null
      stock_qty: number
      stock_value_rub: number
    }[]
    const товарБезПродаж = products.find((row) => row.name === 'Товар без продаж')
    expect(товарБезПродаж).toBeDefined()
    expect(товарБезПродаж?.revenue_rub).toBe(0)
    expect(товарБезПродаж?.margin).toBeNull()
    expect(товарБезПродаж?.stock_qty).toBe(0)

    const marketplacesRes = await app.request(`/api/marketplaces?${query}`)
    expect(marketplacesRes.status).toBe(200)
    const marketplaces = (await marketplacesRes.json()) as {
      marketplaces: { code: string; revenue_rub: number; expense_breakdown: Record<string, number> }[]
    }
    expect(marketplaces.marketplaces.map((row) => row.code)).toEqual(['ozon', 'wb'])
    expect(marketplaces.marketplaces.reduce((total, row) => total + row.revenue_rub, 0)).toBe(1615500)
    const ozon = marketplaces.marketplaces.find((row) => row.code === 'ozon')
    expect(ozon?.expense_breakdown.commission).toBe(164198)

    const stockRes = await app.request('/api/stock')
    expect(stockRes.status).toBe(200)
    const stock = (await stockRes.json()) as { receipt_item_id: number; qty_left: number; value_rub: number }[]
    expect(stock.reduce((total, row) => total + row.value_rub, 0)).toBe(159850)

    const receiptsRes = await app.request('/api/receipts')
    expect(receiptsRes.status).toBe(200)
    const receipts = (await receiptsRes.json()) as { items: unknown[] }[]
    expect(receipts.length).toBe(71)

    const returnsRes = await app.request('/api/returns')
    expect(returnsRes.status).toBe(200)
    const returns = (await returnsRes.json()) as { restock: number; qty: number }[]
    expect(returns.length).toBe(20)

    const salesRes = await app.request(`/api/sales?${query}`)
    expect(salesRes.status).toBe(200)
    const sales = (await salesRes.json()) as {
      sale_item_id: number
      sold_at: string
      revenue_rub: number
      commission_rub: number
      logistics_rub: number
      advertising_rub: number
      fee_refund_rub: number
    }[]
    expect(sales.length).toBe(600)
    expect(sales[0]?.commission_rub).toBe(300)
    expect(sales[0]?.logistics_rub).toBe(100)
    expect(sales[0]?.advertising_rub).toBe(150)
    const wbSale = sales.find((row) => row.sold_at === '2026-12-06')
    expect(wbSale?.fee_refund_rub).toBe(150)

    const detailRes = await app.request(`/api/sales/${sales[0]?.sale_item_id}`)
    expect(detailRes.status).toBe(200)
    const detail = (await detailRes.json()) as {
      allocations: { qty: number; unit_cost_rub: number }[]
      totals: { revenue_rub: number; cogs_rub: number }
    }
    expect(detail.allocations.map((row) => [row.qty, row.unit_cost_rub])).toEqual([
      [1, 800],
      [1, 1000],
    ])
    expect(detail.totals.cogs_rub).toBe(1800)

    const badIdRes = await app.request('/api/sales/abc')
    expect(badIdRes.status).toBe(400)
    const missingIdRes = await app.request('/api/sales/99999')
    expect(missingIdRes.status).toBe(404)
    const missingBody = (await missingIdRes.json()) as { error: { code: string } }
    expect(missingBody.error.code).toBe('not_found')

    const badReturnRes = await app.request('/api/returns', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        returned_at: '2026-12-10',
        sale_item_id: sales[0]?.sale_item_id,
        qty: 99,
        refund_rub: 100,
        fee_refund_rub: 0,
        restock: 0,
      }),
    })
    expect(badReturnRes.status).toBe(400)

    const returnRes = await app.request('/api/returns', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        returned_at: '2026-12-10',
        sale_item_id: sales[0]?.sale_item_id,
        qty: 1,
        refund_rub: 1500,
        fee_refund_rub: 150,
        restock: 0,
      }),
    })
    expect(returnRes.status).toBe(201)
    const created = (await returnRes.json()) as { id: number }
    expect(created.id).toBeGreaterThan(0)

    const afterRes = await app.request(`/api/summary?${query}`)
    const after = (await afterRes.json()) as { revenue_rub: number; expenses_rub: number; profit_rub: number }
    expect(after.revenue_rub).toBe(1614000)
    expect(after.expenses_rub).toBe(476186)
    expect(after.profit_rub).toBe(195414)

    const missingProductRes = await app.request('/api/receipts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ received_at: '2026-12-10', product_id: 99999, qty: 1, unit_cost_rub: 100 }),
    })
    expect(missingProductRes.status).toBe(404)

    const unknownRouteRes = await app.request('/api/unknown')
    expect(unknownRouteRes.status).toBe(404)
    const unknownRoute = (await unknownRouteRes.json()) as { error: { code: string } }
    expect(unknownRoute.error.code).toBe('not_found')
  })
})

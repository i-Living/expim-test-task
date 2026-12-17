import type { Database } from 'bun:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { domainError } from './errors'
import { marginOf, sumRub } from './money'
import type { MarketplaceCode } from './types'

const sqlCache = new Map<string, string>()

const readSql = (name: string): string => {
  const cached = sqlCache.get(name)
  if (cached !== undefined) return cached
  const text = readFileSync(join(import.meta.dir, '../../sql', name), 'utf8')
  sqlCache.set(name, text)
  return text
}

export type ReportQuery = {
  from: string
  to: string
  marketplace?: MarketplaceCode
}

export type ProfitBySaleRow = {
  sold_at: string
  sale_doc: string | null
  marketplace: MarketplaceCode
  product: string
  sale_item_id: number
  sold_qty: number
  returned_qty: number
  scrapped_qty: number
  revenue_rub: number
  cogs_rub: number
  expenses_rub: number
  profit_rub: number
}

export type StockRow = {
  product: string
  received_at: string
  receipt_item_id: number
  qty_left: number
  unit_cost_rub: number
  value_rub: number
}

export type MoneyTotals = {
  revenue_rub: number
  cogs_rub: number
  expenses_rub: number
  profit_rub: number
  margin: number | null
}

export type SummaryResponse = MoneyTotals & {
  from: string
  to: string
  marketplace: MarketplaceCode | null
  stock_qty: number
  stock_value_rub: number
}

export type ProductRow = MoneyTotals & {
  product_id: number
  sku: string
  name: string
  stock_qty: number
  stock_value_rub: number
}

export type MarketplaceRow = MoneyTotals & {
  code: MarketplaceCode
  name: string
  expense_breakdown: Record<string, number>
}

export type MarketplacesResponse = {
  from: string
  to: string
  marketplace: MarketplaceCode | null
  marketplaces: MarketplaceRow[]
}

export type SaleRow = ProfitBySaleRow & {
  sale_id: number
  product_id: number
  sku: string
  unit_price_rub: number
  shortfall_qty: number
  available_qty: number
  commission_rub: number
  logistics_rub: number
  advertising_rub: number
  other_rub: number
  fee_refund_rub: number
  margin: number | null
}

export type SaleDetailResponse = {
  sale_item_id: number
  sale_id: number
  sold_at: string
  sale_doc: string | null
  marketplace: MarketplaceCode
  product_id: number
  product: string
  sku: string
  qty: number
  unit_price_rub: number
  shortfall_qty: number
  allocations: {
    receipt_item_id: number
    received_at: string
    qty: number
    unit_cost_rub: number
    amount_rub: number
  }[]
  expenses: { kind: string; amount_rub: number }[]
  returns: {
    id: number
    returned_at: string
    qty: number
    refund_rub: number
    fee_refund_rub: number
    restock: 0 | 1
    lots: { receipt_item_id: number; received_at: string; qty: number }[]
  }[]
  returned_qty: number
  scrapped_qty: number
  totals: MoneyTotals
}

export type ReceiptRow = {
  id: number
  source: string
  external_doc_id: string
  doc_number: string | null
  received_at: string
  items: {
    receipt_item_id: number
    product_id: number
    product: string
    sku: string
    qty: number
    unit_cost_rub: number
    amount_rub: number
  }[]
}

export type ReturnsRow = {
  id: number
  source: string
  external_doc_id: string
  doc_number: string
  marketplace: MarketplaceCode
  sale_id: number
  sale_item_id: number
  returned_at: string
  product: string
  qty: number
  refund_rub: number
  fee_refund_rub: number
  restock: 0 | 1
  lots: { receipt_item_id: number; received_at: string; qty: number }[]
}

const totalsFromRows = (rows: readonly ProfitBySaleRow[]): MoneyTotals => {
  const revenueRub = sumRub(rows.map((row) => row.revenue_rub))
  const cogsRub = sumRub(rows.map((row) => row.cogs_rub))
  const expensesRub = sumRub(rows.map((row) => row.expenses_rub))
  const profitRub = sumRub(rows.map((row) => row.profit_rub))
  return {
    revenue_rub: revenueRub,
    cogs_rub: cogsRub,
    expenses_rub: expensesRub,
    profit_rub: profitRub,
    margin: marginOf(profitRub, revenueRub),
  }
}

const loadProfitRows = (db: Database, query: ReportQuery): ProfitBySaleRow[] => {
  const rows = db.query(readSql('profit_by_sale.sql')).all({ from: query.from, to: query.to }) as ProfitBySaleRow[]
  return query.marketplace ? rows.filter((row) => row.marketplace === query.marketplace) : rows
}

const loadStock = (db: Database): StockRow[] => db.query(readSql('stock.sql')).all() as StockRow[]

export const getSummary = (db: Database, query: ReportQuery): SummaryResponse => {
  const rows = loadProfitRows(db, query)
  const totals = totalsFromRows(rows)
  const stock = loadStock(db)
  return {
    from: query.from,
    to: query.to,
    marketplace: query.marketplace ?? null,
    ...totals,
    stock_qty: sumRub(stock.map((lot) => lot.qty_left)),
    stock_value_rub: sumRub(stock.map((lot) => lot.value_rub)),
  }
}

export const getProducts = (db: Database, query: ReportQuery): ProductRow[] => {
  const rows = loadProfitRows(db, query)
  const products = db.query('SELECT id, sku, name FROM products ORDER BY id').all() as {
    id: number
    sku: string
    name: string
  }[]
  const stock = loadStock(db)

  const profitByProduct = new Map<string, ProfitBySaleRow[]>()
  for (const row of rows) {
    const list = profitByProduct.get(row.product) ?? []
    list.push(row)
    profitByProduct.set(row.product, list)
  }
  const stockByProduct = new Map<string, { qty: number; value: number }>()
  for (const lot of stock) {
    const current = stockByProduct.get(lot.product) ?? { qty: 0, value: 0 }
    current.qty += lot.qty_left
    current.value += lot.value_rub
    stockByProduct.set(lot.product, current)
  }

  const result: ProductRow[] = products.map((product) => {
    const totals = totalsFromRows(profitByProduct.get(product.name) ?? [])
    const stockTotals = stockByProduct.get(product.name) ?? { qty: 0, value: 0 }
    return {
      product_id: product.id,
      sku: product.sku,
      name: product.name,
      ...totals,
      stock_qty: stockTotals.qty,
      stock_value_rub: stockTotals.value,
    }
  })
  return result.sort((a, b) => b.profit_rub - a.profit_rub || a.name.localeCompare(b.name))
}

export const getMarketplaces = (db: Database, query: ReportQuery): MarketplacesResponse => {
  const rows = loadProfitRows(db, query)
  const marketplaces = db.query('SELECT id, code, name FROM marketplaces ORDER BY id').all() as {
    id: number
    code: MarketplaceCode
    name: string
  }[]
  const breakdownRows = db.query(readSql('expenses_by_marketplace.sql')).all() as {
    marketplace: MarketplaceCode
    kind: string
    amount_rub: number
  }[]
  const filtered = query.marketplace
    ? marketplaces.filter((marketplace) => marketplace.code === query.marketplace)
    : marketplaces

  return {
    from: query.from,
    to: query.to,
    marketplace: query.marketplace ?? null,
    marketplaces: filtered.map((marketplace) => {
      const totals = totalsFromRows(rows.filter((row) => row.marketplace === marketplace.code))
      const expenseBreakdown: Record<string, number> = {}
      for (const row of breakdownRows) {
        if (row.marketplace === marketplace.code) expenseBreakdown[row.kind] = row.amount_rub
      }
      return {
        code: marketplace.code,
        name: marketplace.name,
        ...totals,
        expense_breakdown: expenseBreakdown,
      }
    }),
  }
}

export const getSales = (db: Database, query: ReportQuery): SaleRow[] => {
  const rows = loadProfitRows(db, query)
  const extra = db
    .query(
      `SELECT si.id AS sale_item_id, si.sale_id AS sale_id, si.product_id AS product_id,
              si.unit_price_rub AS unit_price_rub, si.shortfall_qty AS shortfall_qty, p.sku AS sku
       FROM sale_items si
       JOIN products p ON p.id = si.product_id`,
    )
    .all() as {
    sale_item_id: number
    sale_id: number
    product_id: number
    unit_price_rub: number
    shortfall_qty: number
    sku: string
  }[]
  const extraById = new Map(extra.map((row) => [row.sale_item_id, row]))
  const expenseRows = db
    .query(
      `SELECT sale_item_id, kind, SUM(amount_rub) AS amount_rub
       FROM expenses
       WHERE sale_item_id IS NOT NULL
       GROUP BY sale_item_id, kind`,
    )
    .all() as { sale_item_id: number; kind: string; amount_rub: number }[]
  const expensesByItem = new Map<number, Record<string, number>>()
  for (const row of expenseRows) {
    const current = expensesByItem.get(row.sale_item_id) ?? {}
    current[row.kind] = row.amount_rub
    expensesByItem.set(row.sale_item_id, current)
  }
  const feeRefundRows = db
    .query('SELECT sale_item_id, SUM(fee_refund_rub) AS fee_refund_rub FROM return_items GROUP BY sale_item_id')
    .all() as { sale_item_id: number; fee_refund_rub: number }[]
  const feeRefundByItem = new Map(feeRefundRows.map((row) => [row.sale_item_id, row.fee_refund_rub]))
  return rows.map((row) => {
    const item = extraById.get(row.sale_item_id)
    const breakdown = expensesByItem.get(row.sale_item_id) ?? {}
    return {
      ...row,
      sale_id: item?.sale_id ?? 0,
      product_id: item?.product_id ?? 0,
      sku: item?.sku ?? '',
      unit_price_rub: item?.unit_price_rub ?? 0,
      shortfall_qty: item?.shortfall_qty ?? 0,
      available_qty: row.sold_qty - row.returned_qty,
      commission_rub: breakdown.commission ?? 0,
      logistics_rub: breakdown.logistics ?? 0,
      advertising_rub: breakdown.advertising ?? 0,
      other_rub: breakdown.other ?? 0,
      fee_refund_rub: feeRefundByItem.get(row.sale_item_id) ?? 0,
      margin: marginOf(row.profit_rub, row.revenue_rub),
    }
  })
}

export const getSaleDetail = (db: Database, saleItemId: number): SaleDetailResponse => {
  const base = db
    .query(
      `SELECT si.id AS sale_item_id, si.sale_id AS sale_id, s.sold_at AS sold_at, s.doc_number AS sale_doc,
              m.code AS marketplace, si.product_id AS product_id, p.name AS product, p.sku AS sku,
              si.qty AS qty, si.unit_price_rub AS unit_price_rub, si.shortfall_qty AS shortfall_qty
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       JOIN products p ON p.id = si.product_id
       JOIN marketplaces m ON m.id = s.marketplace_id
       WHERE si.id = ?`,
    )
    .get(saleItemId) as {
    sale_item_id: number
    sale_id: number
    sold_at: string
    sale_doc: string | null
    marketplace: MarketplaceCode
    product_id: number
    product: string
    sku: string
    qty: number
    unit_price_rub: number
    shortfall_qty: number
  } | null
  if (!base) throw domainError(404, 'not_found', `sale item ${saleItemId} not found`)

  const allocations = db
    .query(
      `SELECT a.receipt_item_id AS receipt_item_id, r.received_at AS received_at,
              a.qty AS qty, a.unit_cost_rub AS unit_cost_rub, a.qty * a.unit_cost_rub AS amount_rub
       FROM sale_item_allocations a
       JOIN receipt_items ri ON ri.id = a.receipt_item_id
       JOIN receipts r ON r.id = ri.receipt_id
       WHERE a.sale_item_id = ?
       ORDER BY a.id`,
    )
    .all(saleItemId) as {
    receipt_item_id: number
    received_at: string
    qty: number
    unit_cost_rub: number
    amount_rub: number
  }[]

  const expenses = db
    .query(
      'SELECT kind, SUM(amount_rub) AS amount_rub FROM expenses WHERE sale_item_id = ? GROUP BY kind ORDER BY kind',
    )
    .all(saleItemId) as { kind: string; amount_rub: number }[]

  const returnItems = db
    .query(
      `SELECT r.id AS id, r.returned_at AS returned_at, ri.id AS return_item_id, ri.qty AS qty,
              ri.refund_rub AS refund_rub, ri.fee_refund_rub AS fee_refund_rub, ri.restock AS restock
       FROM return_items ri
       JOIN returns r ON r.id = ri.return_id
       WHERE ri.sale_item_id = ?
       ORDER BY r.returned_at, r.id, ri.id`,
    )
    .all(saleItemId) as {
    id: number
    returned_at: string
    return_item_id: number
    qty: number
    refund_rub: number
    fee_refund_rub: number
    restock: 0 | 1
  }[]

  const returns = returnItems.map((item) => {
    const lots = db
      .query(
        `SELECT ril.receipt_item_id AS receipt_item_id, rc.received_at AS received_at, ril.qty AS qty
         FROM return_item_lots ril
         JOIN receipt_items rci ON rci.id = ril.receipt_item_id
         JOIN receipts rc ON rc.id = rci.receipt_id
         WHERE ril.return_item_id = ?
         ORDER BY ril.id`,
      )
      .all(item.return_item_id) as { receipt_item_id: number; received_at: string; qty: number }[]
    return {
      id: item.id,
      returned_at: item.returned_at,
      qty: item.qty,
      refund_rub: item.refund_rub,
      fee_refund_rub: item.fee_refund_rub,
      restock: item.restock,
      lots,
    }
  })

  const returnedQty = sumRub(returnItems.map((item) => item.qty))
  const scrappedQty = sumRub(returnItems.filter((item) => item.restock === 0).map((item) => item.qty))
  const refundRub = sumRub(returnItems.map((item) => item.refund_rub))
  const feeRefundRub = sumRub(returnItems.map((item) => item.fee_refund_rub))
  const revenueRub = base.qty * base.unit_price_rub - refundRub
  const cogsRub = sumRub(allocations.map((allocation) => allocation.amount_rub))
  const expensesRub = sumRub(expenses.map((expense) => expense.amount_rub)) - feeRefundRub
  const profitRub = revenueRub - cogsRub - expensesRub

  return {
    ...base,
    allocations,
    expenses,
    returns,
    returned_qty: returnedQty,
    scrapped_qty: scrappedQty,
    totals: {
      revenue_rub: revenueRub,
      cogs_rub: cogsRub,
      expenses_rub: expensesRub,
      profit_rub: profitRub,
      margin: marginOf(profitRub, revenueRub),
    },
  }
}

export const getReceipts = (db: Database): ReceiptRow[] => {
  const receipts = db
    .query(
      'SELECT id, source, external_doc_id, doc_number, received_at FROM receipts ORDER BY received_at DESC, id DESC',
    )
    .all() as { id: number; source: string; external_doc_id: string; doc_number: string | null; received_at: string }[]
  const itemsStmt = db.prepare(
    `SELECT ri.id AS receipt_item_id, ri.product_id AS product_id, p.name AS product, p.sku AS sku,
            ri.qty AS qty, ri.unit_cost_rub AS unit_cost_rub, ri.qty * ri.unit_cost_rub AS amount_rub
     FROM receipt_items ri
     JOIN products p ON p.id = ri.product_id
     WHERE ri.receipt_id = ?
     ORDER BY ri.id`,
  )
  return receipts.map((receipt) => ({
    ...receipt,
    items: itemsStmt.all(receipt.id) as ReceiptRow['items'],
  }))
}

export const getStock = (db: Database): StockRow[] => loadStock(db)

export const getReturns = (db: Database): ReturnsRow[] => {
  const rows = db
    .query(
      `SELECT r.id AS id, r.source AS source, r.external_doc_id AS external_doc_id, m.code AS marketplace,
              r.sale_id AS sale_id, ri.id AS return_item_id, ri.sale_item_id AS sale_item_id,
              r.returned_at AS returned_at, p.name AS product, ri.qty AS qty,
              ri.refund_rub AS refund_rub, ri.fee_refund_rub AS fee_refund_rub, ri.restock AS restock
       FROM returns r
       JOIN marketplaces m ON m.id = r.marketplace_id
       JOIN return_items ri ON ri.return_id = r.id
       JOIN products p ON p.id = ri.product_id
       ORDER BY r.returned_at DESC, r.id DESC`,
    )
    .all() as {
    id: number
    source: string
    external_doc_id: string
    marketplace: MarketplaceCode
    sale_id: number
    return_item_id: number
    sale_item_id: number
    returned_at: string
    product: string
    qty: number
    refund_rub: number
    fee_refund_rub: number
    restock: 0 | 1
  }[]
  const lotsStmt = db.prepare(
    `SELECT ril.receipt_item_id AS receipt_item_id, rc.received_at AS received_at, ril.qty AS qty
     FROM return_item_lots ril
     JOIN receipt_items rci ON rci.id = ril.receipt_item_id
     JOIN receipts rc ON rc.id = rci.receipt_id
     WHERE ril.return_item_id = ?
     ORDER BY ril.id`,
  )
  return rows.map((row) => ({
    id: row.id,
    source: row.source,
    external_doc_id: row.external_doc_id,
    doc_number: row.source === 'manual' ? 'manual' : row.external_doc_id,
    marketplace: row.marketplace,
    sale_id: row.sale_id,
    sale_item_id: row.sale_item_id,
    returned_at: row.returned_at,
    product: row.product,
    qty: row.qty,
    refund_rub: row.refund_rub,
    fee_refund_rub: row.fee_refund_rub,
    restock: row.restock,
    lots: lotsStmt.all(row.return_item_id) as ReturnsRow['lots'],
  }))
}

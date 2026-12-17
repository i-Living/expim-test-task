import type { Database } from 'bun:sqlite'
import { createHash } from 'node:crypto'
import { withTransaction } from '../db/client'
import { DEFAULT_PERIOD } from '../domain/period'
import { recalculate } from '../domain/recalc'
import { createReturn } from '../domain/returns'
import { MARKETPLACE_CODES, type MarketplaceCode } from '../domain/types'
import { type BatchKind, type BatchSource, connectors, type DataKind, fetchReceiptsBatch, type RawBatch } from './mock'

export type ImportStats = { inserted: number; updated: number; unchanged: number }

export type ImportOptions = {
  from?: string
  to?: string
  receipts?: boolean
  catalog?: boolean
  sales?: boolean
  expenses?: boolean
  returns?: boolean
}

type OzonCatalogDoc = { product_id: number; offer_id: string; product_sku: string; name: string }
type WbCatalogDoc = { nmID: number; vendorCode: string; product_sku: string; title: string }

type OzonSaleDoc = {
  posting_number: string
  sold_at: string
  items: { product_id?: number; offer_id: string; name?: string; quantity: number; unit_price_rub: number }[]
}
type WbSaleDoc = {
  srid: string
  date: string
  items: { nmId?: number; vendorCode: string; title?: string; quantity: number; price_rub: number }[]
}

type OzonExpenseDoc = {
  expense_id: string
  posting_number: string
  offer_id: string
  kind: string
  amount_rub: number
  period_from?: string
  period_to?: string
}
type WbExpenseDoc = {
  expense_id: string
  srid: string
  vendorCode: string
  kind: string
  amount_rub: number
  period_from?: string
  period_to?: string
}

type OzonReturnDoc = {
  return_number: string
  returned_at: string
  posting_number: string
  offer_id: string
  quantity: number
  refund_rub: number
  fee_refund_rub: number
  restock: 0 | 1
}
type WbReturnDoc = {
  return_number: string
  returned_at: string
  srid: string
  vendorCode: string
  quantity: number
  refund_rub: number
  fee_refund_rub: number
  restock: 0 | 1
}

type ReceiptFixtureDoc = {
  external_doc_id: string
  doc_number?: string
  received_at: string
  items: { sku: string; qty: number; unit_cost_rub: number }[]
}

type CatalogItem = {
  productSku: string
  name: string
  externalSku: string
  externalProductId: string
}

type SaleDoc = {
  externalId: string
  soldAt: string
  items: { externalSku: string; qty: number; unitPriceRub: number }[]
}

type ExpenseDoc = {
  externalId: string
  saleExternalId: string
  externalSku: string
  kind: string
  amountRub: number
  periodFrom?: string
  periodTo?: string
}

type ReturnDoc = {
  externalId: string
  returnedAt: string
  saleExternalId: string
  externalSku: string
  qty: number
  refundRub: number
  feeRefundRub: number
  restock: 0 | 1
}

type ReceiptDoc = {
  externalId: string
  docNumber?: string
  receivedAt: string
  items: { sku: string; qty: number; unitCostRub: number }[]
}

type RawDocument = { externalId: string; doc: unknown }

const stableValue = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stableValue)
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>
    const sorted: Record<string, unknown> = {}
    for (const key of Object.keys(source).sort()) sorted[key] = stableValue(source[key])
    return sorted
  }
  return value
}

export const stableStringify = (value: unknown): string => JSON.stringify(stableValue(value))

export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex')

export const contentHash = (value: unknown): string => sha256(stableStringify(value))

const sortReturnDocs = (docs: RawDocument[]): RawDocument[] =>
  docs.sort((a, b) => {
    const dateA = String((a.doc as { returned_at?: string }).returned_at ?? '')
    const dateB = String((b.doc as { returned_at?: string }).returned_at ?? '')
    if (dateA !== dateB) return dateA < dateB ? -1 : 1
    return a.externalId.localeCompare(b.externalId)
  })

const extractDocuments = (source: BatchSource, kind: BatchKind, payload: unknown): RawDocument[] => {
  if (source === 'ozon' && kind === 'catalog') {
    const items = (payload as { result?: { items?: OzonCatalogDoc[] } }).result?.items ?? []
    return items.map((doc) => ({ externalId: doc.offer_id, doc }))
  }
  if (source === 'ozon' && kind === 'sales') {
    const items = (payload as { result?: { items?: OzonSaleDoc[] } }).result?.items ?? []
    return items.map((doc) => ({ externalId: doc.posting_number, doc }))
  }
  if (source === 'ozon' && kind === 'expenses') {
    const items = (payload as { result?: { items?: OzonExpenseDoc[] } }).result?.items ?? []
    return items.map((doc) => ({ externalId: doc.expense_id, doc }))
  }
  if (source === 'ozon' && kind === 'returns') {
    const items = (payload as { result?: { items?: OzonReturnDoc[] } }).result?.items ?? []
    return sortReturnDocs(items.map((doc) => ({ externalId: doc.return_number, doc })))
  }
  if (source === 'wb' && kind === 'catalog') {
    const items = (payload as { cards?: WbCatalogDoc[] }).cards ?? []
    return items.map((doc) => ({ externalId: doc.vendorCode, doc }))
  }
  if (source === 'wb' && kind === 'sales') {
    const items = (payload as { report?: WbSaleDoc[] }).report ?? []
    return items.map((doc) => ({ externalId: doc.srid, doc }))
  }
  if (source === 'wb' && kind === 'expenses') {
    const items = (payload as { report?: WbExpenseDoc[] }).report ?? []
    return items.map((doc) => ({ externalId: doc.expense_id, doc }))
  }
  if (source === 'wb' && kind === 'returns') {
    const items = (payload as { report?: WbReturnDoc[] }).report ?? []
    return sortReturnDocs(items.map((doc) => ({ externalId: doc.return_number, doc })))
  }
  if (source === 'manual' && kind === 'receipts') {
    const items = (payload as { receipts?: ReceiptFixtureDoc[] }).receipts ?? []
    return items.map((doc) => ({ externalId: doc.external_doc_id, doc }))
  }
  throw new Error(`unsupported batch ${source}/${kind}`)
}

const loadMarketplaceId = (db: Database, code: MarketplaceCode): number => {
  const row = db.query('SELECT id FROM marketplaces WHERE code = ?').get(code) as { id: number } | null
  if (!row) throw new Error(`marketplace ${code} is not seeded`)
  return row.id
}

const ensureProduct = (db: Database, sku: string, name: string): number => {
  db.query('INSERT INTO products (sku, name) VALUES (?, ?) ON CONFLICT(sku) DO UPDATE SET name = excluded.name').run(
    sku,
    name,
  )
  const row = db.query('SELECT id FROM products WHERE sku = ?').get(sku) as { id: number }
  return row.id
}

const resolveListingProductId = (db: Database, marketplaceId: number, externalSku: string): number => {
  const row = db
    .query('SELECT product_id FROM listings WHERE marketplace_id = ? AND external_sku = ?')
    .get(marketplaceId, externalSku) as { product_id: number } | null
  if (!row) throw new Error(`unknown listing ${externalSku}`)
  return row.product_id
}

const toCatalogItem = (source: MarketplaceCode, doc: unknown): CatalogItem => {
  if (source === 'ozon') {
    const ozon = doc as OzonCatalogDoc
    return {
      productSku: ozon.product_sku,
      name: ozon.name,
      externalSku: ozon.offer_id,
      externalProductId: String(ozon.product_id),
    }
  }
  const wb = doc as WbCatalogDoc
  return {
    productSku: wb.product_sku,
    name: wb.title,
    externalSku: wb.vendorCode,
    externalProductId: String(wb.nmID),
  }
}

const toSaleDoc = (source: MarketplaceCode, doc: unknown): SaleDoc => {
  if (source === 'ozon') {
    const ozon = doc as OzonSaleDoc
    return {
      externalId: ozon.posting_number,
      soldAt: ozon.sold_at,
      items: ozon.items.map((item) => ({
        externalSku: item.offer_id,
        qty: item.quantity,
        unitPriceRub: item.unit_price_rub,
      })),
    }
  }
  const wb = doc as WbSaleDoc
  return {
    externalId: wb.srid,
    soldAt: wb.date,
    items: wb.items.map((item) => ({
      externalSku: item.vendorCode,
      qty: item.quantity,
      unitPriceRub: item.price_rub,
    })),
  }
}

const toExpenseDoc = (source: MarketplaceCode, doc: unknown): ExpenseDoc => {
  if (source === 'ozon') {
    const ozon = doc as OzonExpenseDoc
    return {
      externalId: ozon.expense_id,
      saleExternalId: ozon.posting_number,
      externalSku: ozon.offer_id,
      kind: ozon.kind,
      amountRub: ozon.amount_rub,
      periodFrom: ozon.period_from,
      periodTo: ozon.period_to,
    }
  }
  const wb = doc as WbExpenseDoc
  return {
    externalId: wb.expense_id,
    saleExternalId: wb.srid,
    externalSku: wb.vendorCode,
    kind: wb.kind,
    amountRub: wb.amount_rub,
    periodFrom: wb.period_from,
    periodTo: wb.period_to,
  }
}

const toReturnDoc = (source: MarketplaceCode, doc: unknown): ReturnDoc => {
  if (source === 'ozon') {
    const ozon = doc as OzonReturnDoc
    return {
      externalId: ozon.return_number,
      returnedAt: ozon.returned_at,
      saleExternalId: ozon.posting_number,
      externalSku: ozon.offer_id,
      qty: ozon.quantity,
      refundRub: ozon.refund_rub,
      feeRefundRub: ozon.fee_refund_rub,
      restock: ozon.restock,
    }
  }
  const wb = doc as WbReturnDoc
  return {
    externalId: wb.return_number,
    returnedAt: wb.returned_at,
    saleExternalId: wb.srid,
    externalSku: wb.vendorCode,
    qty: wb.quantity,
    refundRub: wb.refund_rub,
    feeRefundRub: wb.fee_refund_rub,
    restock: wb.restock,
  }
}

const toReceiptDoc = (doc: unknown): ReceiptDoc => {
  const receipt = doc as ReceiptFixtureDoc
  return {
    externalId: receipt.external_doc_id,
    docNumber: receipt.doc_number,
    receivedAt: receipt.received_at,
    items: receipt.items.map((item) => ({ sku: item.sku, qty: item.qty, unitCostRub: item.unit_cost_rub })),
  }
}

const normalizeCatalog = (db: Database, source: MarketplaceCode, item: CatalogItem): void => {
  const marketplaceId = loadMarketplaceId(db, source)
  const productId = ensureProduct(db, item.productSku, item.name)
  db.query(
    `INSERT INTO listings (product_id, marketplace_id, external_sku, external_product_id)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(marketplace_id, external_sku) DO UPDATE SET
       product_id = excluded.product_id,
       external_product_id = excluded.external_product_id`,
  ).run(productId, marketplaceId, item.externalSku, item.externalProductId)
}

const resolveSaleItemId = (
  db: Database,
  source: MarketplaceCode,
  saleExternalId: string,
  externalSku: string,
): number => {
  const marketplaceId = loadMarketplaceId(db, source)
  const productId = resolveListingProductId(db, marketplaceId, externalSku)
  const sale = db
    .query('SELECT id FROM sales WHERE source = ? AND external_doc_id = ?')
    .get(source, saleExternalId) as {
    id: number
  } | null
  if (!sale) throw new Error(`unknown sale ${source}/${saleExternalId}`)
  const saleItem = db
    .query('SELECT id FROM sale_items WHERE sale_id = ? AND product_id = ?')
    .get(sale.id, productId) as { id: number } | null
  if (!saleItem) throw new Error(`unknown sale item for ${source}/${saleExternalId}`)
  return saleItem.id
}

const normalizeSale = (db: Database, source: MarketplaceCode, doc: SaleDoc): void => {
  const marketplaceId = loadMarketplaceId(db, source)
  const existing = db
    .query('SELECT id FROM sales WHERE source = ? AND external_doc_id = ?')
    .get(source, doc.externalId) as { id: number } | null
  let saleId: number
  if (existing) {
    saleId = existing.id
    db.query('UPDATE sales SET doc_number = ?, marketplace_id = ?, sold_at = ? WHERE id = ?').run(
      doc.externalId,
      marketplaceId,
      doc.soldAt,
      saleId,
    )
  } else {
    const res = db
      .query('INSERT INTO sales (source, external_doc_id, doc_number, marketplace_id, sold_at) VALUES (?, ?, ?, ?, ?)')
      .run(source, doc.externalId, doc.externalId, marketplaceId, doc.soldAt)
    saleId = Number(res.lastInsertRowid)
  }
  for (const line of doc.items) {
    const productId = resolveListingProductId(db, marketplaceId, line.externalSku)
    const existingItem = db
      .query('SELECT id FROM sale_items WHERE sale_id = ? AND product_id = ?')
      .get(saleId, productId) as { id: number } | null
    if (existingItem) {
      db.query('UPDATE sale_items SET qty = ?, unit_price_rub = ? WHERE id = ?').run(
        line.qty,
        line.unitPriceRub,
        existingItem.id,
      )
    } else {
      db.query('INSERT INTO sale_items (sale_id, product_id, qty, unit_price_rub) VALUES (?, ?, ?, ?)').run(
        saleId,
        productId,
        line.qty,
        line.unitPriceRub,
      )
    }
  }
}

const normalizeExpense = (db: Database, source: MarketplaceCode, doc: ExpenseDoc): void => {
  const marketplaceId = loadMarketplaceId(db, source)
  const saleItemId = resolveSaleItemId(db, source, doc.saleExternalId, doc.externalSku)
  const productId = resolveListingProductId(db, marketplaceId, doc.externalSku)
  db.query(
    `INSERT INTO expenses (source, external_doc_id, marketplace_id, product_id, sale_item_id, kind, amount_rub, period_from, period_to)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(source, external_doc_id) DO UPDATE SET
       marketplace_id = excluded.marketplace_id,
       product_id = excluded.product_id,
       sale_item_id = excluded.sale_item_id,
       kind = excluded.kind,
       amount_rub = excluded.amount_rub,
       period_from = excluded.period_from,
       period_to = excluded.period_to`,
  ).run(
    source,
    doc.externalId,
    marketplaceId,
    productId,
    saleItemId,
    doc.kind,
    doc.amountRub,
    doc.periodFrom ?? null,
    doc.periodTo ?? null,
  )
}

const normalizeReturn = (db: Database, source: MarketplaceCode, doc: ReturnDoc): void => {
  const saleItemId = resolveSaleItemId(db, source, doc.saleExternalId, doc.externalSku)
  const existing = db
    .query('SELECT id FROM returns WHERE source = ? AND external_doc_id = ?')
    .get(source, doc.externalId) as { id: number } | null
  if (existing) db.query('DELETE FROM returns WHERE id = ?').run(existing.id)
  createReturn(db, {
    source,
    external_doc_id: doc.externalId,
    returned_at: doc.returnedAt,
    sale_item_id: saleItemId,
    qty: doc.qty,
    refund_rub: doc.refundRub,
    fee_refund_rub: doc.feeRefundRub,
    restock: doc.restock,
  })
}

const normalizeReceipt = (db: Database, doc: ReceiptDoc): void => {
  const existing = db
    .query("SELECT id FROM receipts WHERE source = 'manual' AND external_doc_id = ?")
    .get(doc.externalId) as { id: number } | null
  let receiptId: number
  if (existing) {
    receiptId = existing.id
    db.query('UPDATE receipts SET doc_number = ?, received_at = ? WHERE id = ?').run(
      doc.docNumber ?? 'manual',
      doc.receivedAt,
      receiptId,
    )
  } else {
    const res = db
      .query('INSERT INTO receipts (source, external_doc_id, doc_number, received_at) VALUES (?, ?, ?, ?)')
      .run('manual', doc.externalId, doc.docNumber ?? 'manual', doc.receivedAt)
    receiptId = Number(res.lastInsertRowid)
  }
  for (const item of doc.items) {
    const product = db.query('SELECT id FROM products WHERE sku = ?').get(item.sku) as { id: number } | null
    if (!product) throw new Error(`unknown product sku ${item.sku}`)
    const existingItem = db
      .query('SELECT id FROM receipt_items WHERE receipt_id = ? AND product_id = ?')
      .get(receiptId, product.id) as { id: number } | null
    if (existingItem) {
      db.query('UPDATE receipt_items SET qty = ?, unit_cost_rub = ? WHERE id = ?').run(
        item.qty,
        item.unitCostRub,
        existingItem.id,
      )
    } else {
      db.query('INSERT INTO receipt_items (receipt_id, product_id, qty, unit_cost_rub) VALUES (?, ?, ?, ?)').run(
        receiptId,
        product.id,
        item.qty,
        item.unitCostRub,
      )
    }
  }
}

const normalizeDocument = (db: Database, source: BatchSource, kind: BatchKind, doc: unknown): void => {
  if (source !== 'manual' && kind === 'catalog') {
    normalizeCatalog(db, source, toCatalogItem(source, doc))
    return
  }
  if (source !== 'manual' && kind === 'sales') {
    normalizeSale(db, source, toSaleDoc(source, doc))
    return
  }
  if (source !== 'manual' && kind === 'expenses') {
    normalizeExpense(db, source, toExpenseDoc(source, doc))
    return
  }
  if (source !== 'manual' && kind === 'returns') {
    normalizeReturn(db, source, toReturnDoc(source, doc))
    return
  }
  if (source === 'manual' && kind === 'receipts') {
    normalizeReceipt(db, toReceiptDoc(doc))
    return
  }
  throw new Error(`unsupported batch ${source}/${kind}`)
}

export const importBatch = (db: Database, batch: RawBatch): ImportStats => {
  const documents = extractDocuments(batch.source, batch.kind, batch.payload)
  const batchRes = db
    .query(
      `INSERT INTO import_batches (source, kind, period_from, period_to, fetched_at, rows_count, status, checksum)
       VALUES (?, ?, ?, ?, ?, ?, 'ok', ?)`,
    )
    .run(
      batch.source,
      batch.kind,
      batch.period_from,
      batch.period_to,
      batch.fetched_at,
      documents.length,
      contentHash(batch.payload),
    )
  const batchId = Number(batchRes.lastInsertRowid)
  const stats: ImportStats = { inserted: 0, updated: 0, unchanged: 0 }

  for (const { externalId, doc } of documents) {
    const hash = contentHash(doc)
    const existing = db
      .query('SELECT id, content_hash FROM raw_payloads WHERE source = ? AND kind = ? AND external_id = ?')
      .get(batch.source, batch.kind, externalId) as { id: number; content_hash: string } | null
    if (existing && existing.content_hash === hash) {
      stats.unchanged += 1
      continue
    }
    const payloadJson = JSON.stringify(doc)
    if (existing) {
      db.query(
        'UPDATE raw_payloads SET batch_id = ?, payload_json = ?, content_hash = ?, fetched_at = ? WHERE id = ?',
      ).run(batchId, payloadJson, hash, batch.fetched_at, existing.id)
      stats.updated += 1
    } else {
      db.query(
        `INSERT INTO raw_payloads (batch_id, source, kind, external_id, payload_json, content_hash, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(batchId, batch.source, batch.kind, externalId, payloadJson, hash, batch.fetched_at)
      stats.inserted += 1
    }
    normalizeDocument(db, batch.source, batch.kind, doc)
  }
  return stats
}

const accumulate = (total: ImportStats, stats: ImportStats): void => {
  total.inserted += stats.inserted
  total.updated += stats.updated
  total.unchanged += stats.unchanged
}

const fetchBatch = (source: MarketplaceCode, kind: DataKind, from: string, to: string): RawBatch =>
  connectors[source].fetchPeriod(kind, from, to)

export const importFixtures = (db: Database, options: ImportOptions = {}): ImportStats => {
  const flags = { receipts: true, catalog: true, sales: true, expenses: true, returns: true, ...options }
  const from = options.from ?? DEFAULT_PERIOD.from
  const to = options.to ?? DEFAULT_PERIOD.to
  const total: ImportStats = { inserted: 0, updated: 0, unchanged: 0 }

  withTransaction(db, () => {
    if (flags.catalog) {
      for (const source of MARKETPLACE_CODES) {
        accumulate(total, importBatch(db, fetchBatch(source, 'catalog', from, to)))
      }
    }
    if (flags.receipts) accumulate(total, importBatch(db, fetchReceiptsBatch(from, to)))
    if (flags.catalog || flags.receipts) recalculate(db)
    if (flags.sales) {
      for (const source of MARKETPLACE_CODES) {
        accumulate(total, importBatch(db, fetchBatch(source, 'sales', from, to)))
      }
      recalculate(db)
    }
    if (flags.expenses) {
      for (const source of MARKETPLACE_CODES) {
        accumulate(total, importBatch(db, fetchBatch(source, 'expenses', from, to)))
      }
    }
    if (flags.returns) {
      for (const source of MARKETPLACE_CODES) {
        accumulate(total, importBatch(db, fetchBatch(source, 'returns', from, to)))
      }
    }
  })

  return total
}

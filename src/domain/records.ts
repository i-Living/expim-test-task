import type { Database } from 'bun:sqlite'
import { withTransaction } from '../db/client'
import { domainError } from './errors'
import { assertValidDate } from './period'
import { recalculate } from './recalc'
import { MARKETPLACE_CODES, type MarketplaceCode } from './types'

export type CreateReceiptInput = {
  received_at: string
  doc_number?: string
  product_id: number
  qty: number
  unit_cost_rub: number
}

export const createReceipt = (db: Database, input: CreateReceiptInput): { id: number } =>
  withTransaction(db, () => {
    assertValidDate(input.received_at, 'received_at')
    if (!Number.isInteger(input.qty) || input.qty <= 0) {
      throw domainError(400, 'validation_error', 'qty must be a positive integer')
    }
    if (!Number.isInteger(input.unit_cost_rub) || input.unit_cost_rub < 0) {
      throw domainError(400, 'validation_error', 'unit_cost_rub must be a non-negative integer')
    }
    const product = db.query('SELECT id FROM products WHERE id = ?').get(input.product_id)
    if (!product) throw domainError(404, 'not_found', `product ${input.product_id} not found`)

    const res = db
      .query('INSERT INTO receipts (source, external_doc_id, doc_number, received_at) VALUES (?, ?, ?, ?)')
      .run('manual', `manual:${crypto.randomUUID()}`, input.doc_number ?? 'manual', input.received_at)
    const receiptId = Number(res.lastInsertRowid)
    db.query('INSERT INTO receipt_items (receipt_id, product_id, qty, unit_cost_rub) VALUES (?, ?, ?, ?)').run(
      receiptId,
      input.product_id,
      input.qty,
      input.unit_cost_rub,
    )
    recalculate(db)
    return { id: receiptId }
  })

export type CreateSaleInput = {
  sold_at: string
  marketplace: MarketplaceCode
  doc_number?: string
  product_id: number
  qty: number
  unit_price_rub: number
}

export const createSale = (db: Database, input: CreateSaleInput): { id: number } =>
  withTransaction(db, () => {
    assertValidDate(input.sold_at, 'sold_at')
    if (!MARKETPLACE_CODES.includes(input.marketplace)) {
      throw domainError(400, 'validation_error', `unknown marketplace ${input.marketplace}`)
    }
    if (!Number.isInteger(input.qty) || input.qty <= 0) {
      throw domainError(400, 'validation_error', 'qty must be a positive integer')
    }
    if (!Number.isInteger(input.unit_price_rub) || input.unit_price_rub < 0) {
      throw domainError(400, 'validation_error', 'unit_price_rub must be a non-negative integer')
    }
    const product = db.query('SELECT id FROM products WHERE id = ?').get(input.product_id)
    if (!product) throw domainError(404, 'not_found', `product ${input.product_id} not found`)
    const marketplace = db.query('SELECT id FROM marketplaces WHERE code = ?').get(input.marketplace) as {
      id: number
    } | null
    if (!marketplace) throw domainError(404, 'not_found', `marketplace ${input.marketplace} not found`)

    const res = db
      .query('INSERT INTO sales (source, external_doc_id, doc_number, marketplace_id, sold_at) VALUES (?, ?, ?, ?, ?)')
      .run('manual', `manual:${crypto.randomUUID()}`, input.doc_number ?? 'manual', marketplace.id, input.sold_at)
    const saleId = Number(res.lastInsertRowid)
    db.query('INSERT INTO sale_items (sale_id, product_id, qty, unit_price_rub) VALUES (?, ?, ?, ?)').run(
      saleId,
      input.product_id,
      input.qty,
      input.unit_price_rub,
    )
    recalculate(db)
    return { id: saleId }
  })

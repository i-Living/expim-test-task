import type { Database } from 'bun:sqlite'
import { withTransaction } from '../db/client'
import { domainError } from './errors'
import { assertValidDate } from './period'
import { recalculate } from './recalc'

export type CreateReturnInput = {
  source: string
  external_doc_id: string
  returned_at: string
  sale_item_id: number
  qty: number
  refund_rub: number
  fee_refund_rub: number
  restock: 0 | 1
}

type SaleItemSource = {
  id: number
  qty: number
  product_id: number
  sale_id: number
  marketplace_id: number
  sold_at: string
}

type AllocationRow = { receipt_item_id: number; qty: number }

const loadSaleItem = (db: Database, saleItemId: number): SaleItemSource => {
  const row = db
    .query(
      `SELECT si.id AS id, si.qty AS qty, si.product_id AS product_id,
              s.id AS sale_id, s.marketplace_id AS marketplace_id, s.sold_at AS sold_at
       FROM sale_items si
       JOIN sales s ON s.id = si.sale_id
       WHERE si.id = ?`,
    )
    .get(saleItemId) as SaleItemSource | null
  if (!row) throw domainError(404, 'not_found', `sale item ${saleItemId} not found`)
  return row
}

export const distributeReturnLots = (
  db: Database,
  saleItemId: number,
  qty: number,
): { receipt_item_id: number; qty: number }[] => {
  const allocations = db
    .query('SELECT receipt_item_id, qty FROM sale_item_allocations WHERE sale_item_id = ? ORDER BY id DESC')
    .all(saleItemId) as AllocationRow[]
  const lots: { receipt_item_id: number; qty: number }[] = []
  let left = qty
  for (const allocation of allocations) {
    if (left <= 0) break
    const take = Math.min(left, allocation.qty)
    if (take > 0) {
      lots.push({ receipt_item_id: allocation.receipt_item_id, qty: take })
      left -= take
    }
  }
  if (left > 0) {
    throw domainError(400, 'validation_error', `restock qty ${qty} exceeds allocated qty ${qty - left}`)
  }
  return lots
}

export const createReturn = (db: Database, input: CreateReturnInput): { id: number } =>
  withTransaction(db, () => {
    assertValidDate(input.returned_at, 'returned_at')
    if (!Number.isInteger(input.qty) || input.qty <= 0) {
      throw domainError(400, 'validation_error', 'qty must be a positive integer')
    }
    if (input.refund_rub < 0 || input.fee_refund_rub < 0) {
      throw domainError(400, 'validation_error', 'refund_rub and fee_refund_rub must be >= 0')
    }
    if (input.restock !== 0 && input.restock !== 1) {
      throw domainError(400, 'validation_error', 'restock must be 0 or 1')
    }

    const saleItem = loadSaleItem(db, input.sale_item_id)
    if (input.returned_at < saleItem.sold_at) {
      throw domainError(
        400,
        'validation_error',
        `returned_at (${input.returned_at}) must not be earlier than sold_at (${saleItem.sold_at})`,
      )
    }

    const returned = (
      db
        .query('SELECT COALESCE(SUM(qty), 0) AS qty FROM return_items WHERE sale_item_id = ?')
        .get(input.sale_item_id) as {
        qty: number
      }
    ).qty
    if (returned + input.qty > saleItem.qty) {
      throw domainError(
        400,
        'validation_error',
        `returned qty ${returned + input.qty} exceeds sold qty ${saleItem.qty} for sale item ${saleItem.id}`,
      )
    }

    let lots: { receipt_item_id: number; qty: number }[] = []
    if (input.restock === 1) {
      const allocated = (
        db
          .query('SELECT COALESCE(SUM(qty), 0) AS qty FROM sale_item_allocations WHERE sale_item_id = ?')
          .get(input.sale_item_id) as { qty: number }
      ).qty
      if (input.qty > allocated) {
        throw domainError(
          400,
          'validation_error',
          `restock qty ${input.qty} exceeds allocated qty ${allocated} for sale item ${saleItem.id}`,
        )
      }
      lots = distributeReturnLots(db, input.sale_item_id, input.qty)
    }

    const returnRes = db
      .query(
        'INSERT INTO returns (source, external_doc_id, marketplace_id, sale_id, returned_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(input.source, input.external_doc_id, saleItem.marketplace_id, saleItem.sale_id, input.returned_at)
    const returnId = Number(returnRes.lastInsertRowid)
    const itemRes = db
      .query(
        `INSERT INTO return_items (return_id, sale_item_id, product_id, qty, refund_rub, fee_refund_rub, restock)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(returnId, saleItem.id, saleItem.product_id, input.qty, input.refund_rub, input.fee_refund_rub, input.restock)
    const returnItemId = Number(itemRes.lastInsertRowid)
    for (const lot of lots) {
      db.query('INSERT INTO return_item_lots (return_item_id, receipt_item_id, qty) VALUES (?, ?, ?)').run(
        returnItemId,
        lot.receipt_item_id,
        lot.qty,
      )
    }

    recalculate(db)
    return { id: returnId }
  })

export const deleteReturn = (db: Database, returnId: number): void =>
  withTransaction(db, () => {
    const res = db.query('DELETE FROM returns WHERE id = ?').run(returnId)
    if (res.changes === 0) throw domainError(404, 'not_found', `return ${returnId} not found`)
    recalculate(db)
  })

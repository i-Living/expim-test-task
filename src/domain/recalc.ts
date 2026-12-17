import type { Database } from 'bun:sqlite'
import { withTransaction } from '../db/client'
import { allocateFifo, type Lot } from './fifo'

type SaleItemFact = { id: number; qty: number; product_id: number; sold_at: string }

type SaleEvent = { kind: 'sale'; date: string; saleItem: SaleItemFact }

type ReturnEvent = {
  kind: 'return'
  date: string
  returnId: number
  returnItemId: number
  lotId: number
  saleItemId: number
  receiptItemId: number
  qty: number
}

type RecalcEvent = SaleEvent | ReturnEvent

type ReturnLotFact = {
  returnId: number
  returnItemId: number
  lotId: number
  saleItemId: number
  receiptItemId: number
  qty: number
  returnedAt: string
}

type AllocationEntry = { qty: number; unitCostRub: number }

const compareEvents = (a: RecalcEvent, b: RecalcEvent): number => {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.kind !== b.kind) return a.kind === 'sale' ? -1 : 1
  if (a.kind === 'sale' && b.kind === 'sale') return a.saleItem.id - b.saleItem.id
  if (a.kind === 'return' && b.kind === 'return') {
    return a.returnId - b.returnId || a.returnItemId - b.returnItemId || a.lotId - b.lotId
  }
  return 0
}

export const recalculate = (db: Database): void => {
  withTransaction(db, () => {
    const lots = db
      .query(
        `SELECT ri.id AS receiptItemId, ri.product_id AS productId, ri.qty AS qty,
                ri.unit_cost_rub AS unitCostRub, r.received_at AS receivedAt
         FROM receipt_items ri
         JOIN receipts r ON r.id = ri.receipt_id
         ORDER BY r.received_at, ri.id`,
      )
      .all() as Lot[]

    const remaining = new Map<number, number>(lots.map((lot) => [lot.receiptItemId, lot.qty]))
    const lotsByProduct = new Map<number, Lot[]>()
    for (const lot of lots) {
      const list = lotsByProduct.get(lot.productId) ?? []
      list.push(lot)
      lotsByProduct.set(lot.productId, list)
    }

    const saleItems = db
      .query(
        `SELECT si.id AS id, si.qty AS qty, si.product_id AS product_id, s.sold_at AS sold_at
         FROM sale_items si
         JOIN sales s ON s.id = si.sale_id
         ORDER BY s.sold_at, si.id`,
      )
      .all() as SaleItemFact[]

    const returnLots = db
      .query(
        `SELECT r.id AS returnId, ri.id AS returnItemId, ril.id AS lotId,
                ri.sale_item_id AS saleItemId, ril.receipt_item_id AS receiptItemId,
                ril.qty AS qty, r.returned_at AS returnedAt
         FROM return_item_lots ril
         JOIN return_items ri ON ri.id = ril.return_item_id
         JOIN returns r ON r.id = ri.return_id
         WHERE ri.restock = 1
         ORDER BY r.returned_at, r.id, ri.id, ril.id`,
      )
      .all() as ReturnLotFact[]

    const events: RecalcEvent[] = [
      ...saleItems.map((saleItem): SaleEvent => ({ kind: 'sale', date: saleItem.sold_at, saleItem })),
      ...returnLots.map(
        (row): ReturnEvent => ({
          kind: 'return',
          date: row.returnedAt,
          returnId: row.returnId,
          returnItemId: row.returnItemId,
          lotId: row.lotId,
          saleItemId: row.saleItemId,
          receiptItemId: row.receiptItemId,
          qty: row.qty,
        }),
      ),
    ]
    events.sort(compareEvents)

    const allocations = new Map<number, Map<number, AllocationEntry>>()
    const shortfall = new Map<number, number>()

    for (const event of events) {
      if (event.kind === 'sale') {
        const { saleItem } = event
        const availableLots = (lotsByProduct.get(saleItem.product_id) ?? [])
          .map((lot) => ({ ...lot, qty: remaining.get(lot.receiptItemId) ?? 0 }))
          .filter((lot) => lot.qty > 0)
        const { takes, shortfallQty } = allocateFifo(availableLots, saleItem.qty)
        const byLot = allocations.get(saleItem.id) ?? new Map<number, AllocationEntry>()
        for (const take of takes) {
          byLot.set(take.receiptItemId, { qty: take.qty, unitCostRub: take.unitCostRub })
          remaining.set(take.receiptItemId, (remaining.get(take.receiptItemId) ?? 0) - take.qty)
        }
        allocations.set(saleItem.id, byLot)
        shortfall.set(saleItem.id, shortfallQty)
        continue
      }

      const entry = allocations.get(event.saleItemId)?.get(event.receiptItemId)
      if (!entry) continue
      const take = Math.min(event.qty, entry.qty)
      if (take <= 0) continue
      entry.qty -= take
      remaining.set(event.receiptItemId, (remaining.get(event.receiptItemId) ?? 0) + take)
    }

    db.exec('DELETE FROM sale_item_allocations')

    const lotOrder = new Map<number, number>(lots.map((lot, index) => [lot.receiptItemId, index]))
    const insertAllocation = db.prepare(
      'INSERT INTO sale_item_allocations (sale_item_id, receipt_item_id, qty, unit_cost_rub) VALUES (?, ?, ?, ?)',
    )
    const saleItemIds = [...allocations.keys()].sort((a, b) => a - b)
    for (const saleItemId of saleItemIds) {
      const byLot = allocations.get(saleItemId)
      if (!byLot) continue
      const entries = [...byLot.entries()]
        .filter(([, entry]) => entry.qty > 0)
        .sort((a, b) => (lotOrder.get(a[0]) ?? 0) - (lotOrder.get(b[0]) ?? 0))
      for (const [receiptItemId, entry] of entries) {
        insertAllocation.run(saleItemId, receiptItemId, entry.qty, entry.unitCostRub)
      }
    }

    const updateShortfall = db.prepare('UPDATE sale_items SET shortfall_qty = ? WHERE id = ?')
    for (const saleItem of saleItems) {
      updateShortfall.run(shortfall.get(saleItem.id) ?? 0, saleItem.id)
    }
  })
}

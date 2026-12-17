export type Lot = {
  receiptItemId: number
  productId: number
  qty: number
  unitCostRub: number
  receivedAt: string
}

export type LotTake = {
  receiptItemId: number
  qty: number
  unitCostRub: number
}

export type FifoResult = {
  takes: LotTake[]
  shortfallQty: number
}

export const allocateFifo = (lots: readonly Lot[], qty: number): FifoResult => {
  const takes: LotTake[] = []
  let remaining = qty
  for (const lot of lots) {
    if (remaining <= 0) break
    const take = Math.min(remaining, lot.qty)
    if (take > 0) {
      takes.push({ receiptItemId: lot.receiptItemId, qty: take, unitCostRub: lot.unitCostRub })
      remaining -= take
    }
  }
  return { takes, shortfallQty: remaining }
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { hc } from 'hono/client'
import type { AppType } from '../../src/api/routes'
import type {
  MarketplacesResponse,
  ProductRow,
  ReceiptRow,
  ReturnsRow,
  SaleDetailResponse,
  SaleRow,
  StockRow,
  SummaryResponse,
} from '../../src/domain/metrics'
import type { MarketplaceCode } from '../../src/domain/types'

export type {
  MarketplacesResponse,
  ProductRow,
  ReceiptRow,
  ReturnsRow,
  SaleDetailResponse,
  SaleRow,
  StockRow,
  SummaryResponse,
}

export const client = hc<AppType>('/')

export const DEFAULT_PERIOD = { from: '2026-12-01', to: '2026-12-31' } as const

export type Period = { from: string; to: string; marketplace: MarketplaceCode | '' }

export type ReceiptBody = {
  received_at: string
  doc_number?: string
  product_id: number
  qty: number
  unit_cost_rub: number
}

export type SaleBody = {
  sold_at: string
  marketplace: MarketplaceCode
  doc_number?: string
  product_id: number
  qty: number
  unit_price_rub: number
}

export type ReturnBody = {
  returned_at: string
  sale_item_id: number
  qty: number
  refund_rub: number
  fee_refund_rub: number
  restock: 0 | 1
}

const errorMessage = async (response: { json: () => Promise<unknown>; status: number }): Promise<string> => {
  try {
    const payload = (await response.json()) as { error?: { message?: string } }
    if (payload.error?.message) return payload.error.message
  } catch {
    // non-JSON error body
  }
  return `HTTP ${response.status}`
}

const reportQuery = (period: Period) =>
  period.marketplace
    ? { from: period.from, to: period.to, marketplace: period.marketplace }
    : { from: period.from, to: period.to }

const periodKey = (endpoint: string, period: Period) => [endpoint, period.from, period.to, period.marketplace] as const

export const useSummary = (period: Period) =>
  useQuery({
    queryKey: periodKey('summary', period),
    queryFn: async (): Promise<SummaryResponse> => {
      const response = await client.api.summary.$get({ query: reportQuery(period) })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useProducts = (period: Period) =>
  useQuery({
    queryKey: periodKey('products', period),
    queryFn: async (): Promise<ProductRow[]> => {
      const response = await client.api.products.$get({ query: reportQuery(period) })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useMarketplaces = (period: Period) =>
  useQuery({
    queryKey: periodKey('marketplaces', period),
    queryFn: async (): Promise<MarketplacesResponse> => {
      const response = await client.api.marketplaces.$get({ query: reportQuery(period) })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useSales = (period: Period) =>
  useQuery({
    queryKey: periodKey('sales', period),
    queryFn: async (): Promise<SaleRow[]> => {
      const response = await client.api.sales.$get({ query: reportQuery(period) })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useSaleDetail = (saleItemId: number) =>
  useQuery({
    queryKey: ['sale-detail', saleItemId],
    queryFn: async (): Promise<SaleDetailResponse> => {
      const response = await client.api.sales[':id'].$get({ param: { id: String(saleItemId) } })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useReceipts = () =>
  useQuery({
    queryKey: ['receipts'],
    queryFn: async (): Promise<ReceiptRow[]> => {
      const response = await client.api.receipts.$get()
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useStock = () =>
  useQuery({
    queryKey: ['stock'],
    queryFn: async (): Promise<StockRow[]> => {
      const response = await client.api.stock.$get()
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

export const useReturns = () =>
  useQuery({
    queryKey: ['returns'],
    queryFn: async (): Promise<ReturnsRow[]> => {
      const response = await client.api.returns.$get()
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
  })

const useInvalidateAll = () => {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries()
  }
}

export const useCreateReceipt = () => {
  const invalidateAll = useInvalidateAll()
  return useMutation({
    mutationFn: async (body: ReceiptBody) => {
      const response = await client.api.receipts.$post({ json: body })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
    onSuccess: invalidateAll,
  })
}

export const useCreateSale = () => {
  const invalidateAll = useInvalidateAll()
  return useMutation({
    mutationFn: async (body: SaleBody) => {
      const response = await client.api.sales.$post({ json: body })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
    onSuccess: invalidateAll,
  })
}

export const useCreateReturn = () => {
  const invalidateAll = useInvalidateAll()
  return useMutation({
    mutationFn: async (body: ReturnBody) => {
      const response = await client.api.returns.$post({ json: body })
      if (!response.ok) throw new Error(await errorMessage(response))
      return response.json()
    },
    onSuccess: invalidateAll,
  })
}

export const useDeleteReceipt = () => {
  const invalidateAll = useInvalidateAll()
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await client.api.receipts[':id'].$delete({ param: { id: String(id) } })
      if (!response.ok) throw new Error(await errorMessage(response))
    },
    onSuccess: invalidateAll,
  })
}

export const useDeleteSale = () => {
  const invalidateAll = useInvalidateAll()
  return useMutation({
    mutationFn: async (saleItemId: number) => {
      const response = await client.api.sales[':id'].$delete({ param: { id: String(saleItemId) } })
      if (!response.ok) throw new Error(await errorMessage(response))
    },
    onSuccess: invalidateAll,
  })
}

export const useDeleteReturn = () => {
  const invalidateAll = useInvalidateAll()
  return useMutation({
    mutationFn: async (id: number) => {
      const response = await client.api.returns[':id'].$delete({ param: { id: String(id) } })
      if (!response.ok) throw new Error(await errorMessage(response))
    },
    onSuccess: invalidateAll,
  })
}

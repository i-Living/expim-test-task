import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { MarketplaceCode } from '../domain/types'

export type DataKind = 'catalog' | 'sales' | 'returns' | 'expenses'
export type BatchSource = MarketplaceCode | 'manual'
export type BatchKind = DataKind | 'receipts'

export type RawBatch = {
  source: BatchSource
  kind: BatchKind
  period_from: string
  period_to: string
  fetched_at: string
  payload: unknown
}

export type Connector = {
  fetchPeriod: (kind: DataKind, from: string, to: string) => RawBatch
}

const fixturesDir = join(import.meta.dir, '../../fixtures')

const readFixture = (relativePath: string): unknown => JSON.parse(readFileSync(join(fixturesDir, relativePath), 'utf8'))

const createMockConnector = (source: MarketplaceCode): Connector => ({
  fetchPeriod: (kind, from, to) => ({
    source,
    kind,
    period_from: from,
    period_to: to,
    fetched_at: new Date().toISOString(),
    payload: readFixture(`${source}/${kind}.json`),
  }),
})

export const connectors: Record<MarketplaceCode, Connector> = {
  ozon: createMockConnector('ozon'),
  wb: createMockConnector('wb'),
}

export const fetchReceiptsBatch = (from: string, to: string): RawBatch => ({
  source: 'manual',
  kind: 'receipts',
  period_from: from,
  period_to: to,
  fetched_at: new Date().toISOString(),
  payload: readFixture('receipts.json'),
})

import type { Database } from 'bun:sqlite'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { logger } from 'hono/logger'
import { z } from 'zod'
import { importFixtures } from '../connectors/normalize'
import { domainError, isDomainError } from '../domain/errors'
import {
  getMarketplaces,
  getProducts,
  getReceipts,
  getReturns,
  getSaleDetail,
  getSales,
  getStock,
  getSummary,
} from '../domain/metrics'
import { isValidDate } from '../domain/period'
import { createReceipt, createSale, deleteReceipt, deleteSaleByItem } from '../domain/records'
import { createReturn, deleteReturn } from '../domain/returns'
import { MARKETPLACE_CODES } from '../domain/types'

const dateSchema = z.string().refine(isValidDate, { message: 'must be a valid YYYY-MM-DD date' })
const positiveInt = z.number().int().positive()
const nonNegativeInt = z.number().int().nonnegative()

export const reportQuerySchema = z
  .object({
    from: dateSchema,
    to: dateSchema,
    marketplace: z.enum(MARKETPLACE_CODES).optional(),
  })
  .refine((query) => query.from <= query.to, { message: 'from must be on or before to' })

export const receiptBodySchema = z.object({
  received_at: dateSchema,
  doc_number: z.string().min(1).optional(),
  product_id: positiveInt,
  qty: positiveInt,
  unit_cost_rub: nonNegativeInt,
})

export const saleBodySchema = z.object({
  sold_at: dateSchema,
  marketplace: z.enum(MARKETPLACE_CODES),
  doc_number: z.string().min(1).optional(),
  product_id: positiveInt,
  qty: positiveInt,
  unit_price_rub: nonNegativeInt,
})

export const returnBodySchema = z.object({
  returned_at: dateSchema,
  sale_item_id: positiveInt,
  qty: positiveInt,
  refund_rub: nonNegativeInt,
  fee_refund_rub: nonNegativeInt,
  restock: z.union([z.literal(0), z.literal(1)]),
})

const errorBody = (code: string, message: string) => ({ error: { code, message } })

const issuesMessage = (issues: readonly { path: readonly PropertyKey[]; message: string }[]): string =>
  issues.map((issue) => `${issue.path.map(String).join('.') || 'request'}: ${issue.message}`).join('; ')

const parseId = (raw: string | undefined): number => {
  if (!raw || !/^\d+$/.test(raw)) {
    throw domainError(400, 'validation_error', 'id must be a positive integer')
  }
  const id = Number(raw)
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw domainError(400, 'validation_error', 'id must be a positive integer')
  }
  return id
}

export const createApp = (db: Database) =>
  new Hono()
    .use(logger())
    .get(
      '/api/summary',
      zValidator('query', reportQuerySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => c.json(getSummary(db, c.req.valid('query'))),
    )
    .get(
      '/api/products',
      zValidator('query', reportQuerySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => c.json(getProducts(db, c.req.valid('query'))),
    )
    .get(
      '/api/marketplaces',
      zValidator('query', reportQuerySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => c.json(getMarketplaces(db, c.req.valid('query'))),
    )
    .get(
      '/api/sales',
      zValidator('query', reportQuerySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => c.json(getSales(db, c.req.valid('query'))),
    )
    .get('/api/sales/:id', (c) => c.json(getSaleDetail(db, parseId(c.req.param('id')))))
    .get('/api/receipts', (c) => c.json(getReceipts(db)))
    .get('/api/stock', (c) => c.json(getStock(db)))
    .get('/api/returns', (c) => c.json(getReturns(db)))
    .post(
      '/api/receipts',
      zValidator('json', receiptBodySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => c.json(createReceipt(db, c.req.valid('json')), 201),
    )
    .delete('/api/receipts/:id', (c) => {
      deleteReceipt(db, parseId(c.req.param('id')))
      return c.body(null, 204)
    })
    .post(
      '/api/sales',
      zValidator('json', saleBodySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => c.json(createSale(db, c.req.valid('json')), 201),
    )
    .delete('/api/sales/:id', (c) => {
      deleteSaleByItem(db, parseId(c.req.param('id')))
      return c.body(null, 204)
    })
    .post(
      '/api/returns',
      zValidator('json', returnBodySchema, (result, c) =>
        result.success ? undefined : c.json(errorBody('validation_error', issuesMessage(result.error.issues)), 400),
      ),
      (c) => {
        const body = c.req.valid('json')
        const result = createReturn(db, {
          source: 'manual',
          external_doc_id: `manual:${crypto.randomUUID()}`,
          returned_at: body.returned_at,
          sale_item_id: body.sale_item_id,
          qty: body.qty,
          refund_rub: body.refund_rub,
          fee_refund_rub: body.fee_refund_rub,
          restock: body.restock,
        })
        return c.json(result, 201)
      },
    )
    .delete('/api/returns/:id', (c) => {
      deleteReturn(db, parseId(c.req.param('id')))
      return c.body(null, 204)
    })
    .post('/api/import/fixtures', (c) => c.json(importFixtures(db)))
    .notFound((c) => c.json(errorBody('not_found', 'Route not found'), 404))
    .onError((error, c) => {
      if (isDomainError(error)) {
        const status = error.status === 404 ? 404 : 400
        return c.json(errorBody(status === 404 ? 'not_found' : 'validation_error', error.message), status)
      }
      console.error(error)
      return c.json(errorBody('internal_error', 'Internal server error'), 500)
    })

export type AppType = ReturnType<typeof createApp>

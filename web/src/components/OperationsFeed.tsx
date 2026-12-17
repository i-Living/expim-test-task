import { Trash2 } from 'lucide-react'
import { Fragment, useState } from 'react'
import { type Period, useDeleteReceipt, useDeleteReturn, useDeleteSale, useReceipts, useReturns, useSales } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { PaginationBar } from '@/components/PaginationBar'
import { SaleDetail } from '@/components/SaleDetail'
import { SortHead } from '@/components/SortHead'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatDate, formatNumber, formatRub, interpolate, type Lang } from '@/i18n'
import { usePagination } from '@/lib/pagination'
import { type SortValue, sortRows, useSort } from '@/lib/sort'

type FeedItem =
  | {
      kind: 'receipt'
      key: string
      receiptId: number
      date: string
      doc: string
      product: string
      qty: number
      amount: number
    }
  | {
      kind: 'sale'
      key: string
      date: string
      doc: string
      product: string
      qty: number
      amount: number
      saleItemId: number
      shortfallQty: number
    }
  | {
      kind: 'return'
      key: string
      returnId: number
      date: string
      doc: string
      product: string
      qty: number
      amount: number
      restock: 0 | 1
    }

type FeedKey = 'kind' | 'date' | 'doc' | 'product' | 'qty' | 'amount'

type DeleteTarget = {
  kind: FeedItem['kind']
  id: number
  date: string
  doc: string
  product: string
}

const kindOrder: Record<FeedItem['kind'], number> = { receipt: 0, sale: 1, return: 2 }

const feedValue = (item: FeedItem, key: FeedKey): SortValue => (key === 'kind' ? kindOrder[item.kind] : item[key])

const deleteTargetOf = (item: FeedItem): DeleteTarget => ({
  kind: item.kind,
  id: item.kind === 'receipt' ? item.receiptId : item.kind === 'sale' ? item.saleItemId : item.returnId,
  date: item.date,
  doc: item.doc,
  product: item.product,
})

const deleteWarningOf = (kind: FeedItem['kind'], t: Dictionary): string =>
  kind === 'receipt' ? t.deleteReceiptWarning : kind === 'sale' ? t.deleteSaleWarning : t.deleteReturnWarning

export function OperationsFeed({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const sales = useSales(period)
  const receipts = useReceipts()
  const returns = useReturns()
  const deleteReceipt = useDeleteReceipt()
  const deleteSale = useDeleteSale()
  const deleteReturn = useDeleteReturn()
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [pendingDelete, setPendingDelete] = useState<DeleteTarget | null>(null)
  const { sort, toggleSort } = useSort<FeedKey>({ key: 'date', dir: 'desc' })

  const activeDelete =
    pendingDelete?.kind === 'receipt'
      ? deleteReceipt
      : pendingDelete?.kind === 'sale'
        ? deleteSale
        : pendingDelete?.kind === 'return'
          ? deleteReturn
          : null

  const inPeriod = (date: string): boolean => date >= period.from && date <= period.to

  const items: FeedItem[] = [
    ...(receipts.data ?? [])
      .filter((receipt) => inPeriod(receipt.received_at))
      .flatMap((receipt) =>
        receipt.items.map(
          (item): FeedItem => ({
            kind: 'receipt',
            key: `receipt-${receipt.id}-${item.receipt_item_id}`,
            receiptId: receipt.id,
            date: receipt.received_at,
            doc: receipt.doc_number ?? 'manual',
            product: item.product,
            qty: item.qty,
            amount: item.amount_rub,
          }),
        ),
      ),
    ...(sales.data ?? []).map(
      (row): FeedItem => ({
        kind: 'sale',
        key: `sale-${row.sale_item_id}`,
        date: row.sold_at,
        doc: row.sale_doc ?? 'manual',
        product: row.product,
        qty: row.sold_qty,
        amount: row.sold_qty * row.unit_price_rub,
        saleItemId: row.sale_item_id,
        shortfallQty: row.shortfall_qty,
      }),
    ),
    ...(returns.data ?? [])
      .filter(
        (row) => inPeriod(row.returned_at) && (period.marketplace === '' || row.marketplace === period.marketplace),
      )
      .map(
        (row, index): FeedItem => ({
          kind: 'return',
          key: `return-${row.id}-${row.sale_item_id}-${index}`,
          returnId: row.id,
          date: row.returned_at,
          doc: row.doc_number,
          product: row.product,
          qty: row.qty,
          amount: row.refund_rub,
          restock: row.restock,
        }),
      ),
  ]

  const rows = sortRows(items, sort, feedValue, lang)
  const { pageRows, page, pageCount, start, end, total, setPage } = usePagination(rows, {
    resetKey: `${period.from}|${period.to}|${period.marketplace}`,
  })

  if (sales.isPending || receipts.isPending || returns.isPending) return <TableSkeleton rows={5} />
  if (sales.isError || receipts.isError || returns.isError) {
    return (
      <ErrorAlert
        message={sales.error?.message ?? receipts.error?.message ?? returns.error?.message}
        onRetry={() => {
          void sales.refetch()
          void receipts.refetch()
          void returns.refetch()
        }}
        t={t}
      />
    )
  }

  const shortfallTotal = sales.data.reduce((acc, row) => acc + row.shortfall_qty, 0)
  const onSort = (key: FeedKey) => {
    toggleSort(key)
    setPage(1)
  }
  const openDelete = (target: DeleteTarget) => {
    deleteReceipt.reset()
    deleteSale.reset()
    deleteReturn.reset()
    setPendingDelete(target)
  }
  const confirmDelete = () => {
    if (!pendingDelete) return
    const onSuccess = () => {
      if (pendingDelete.kind === 'sale' && expandedId === pendingDelete.id) setExpandedId(null)
      setPendingDelete(null)
    }
    if (pendingDelete.kind === 'receipt') deleteReceipt.mutate(pendingDelete.id, { onSuccess })
    else if (pendingDelete.kind === 'sale') deleteSale.mutate(pendingDelete.id, { onSuccess })
    else deleteReturn.mutate(pendingDelete.id, { onSuccess })
  }

  return (
    <div className="grid gap-3">
      {shortfallTotal > 0 ? (
        <Alert className="border-primary/40 bg-secondary/60">
          <AlertTitle>{interpolate(t.shortfallWarning, { n: shortfallTotal })}</AlertTitle>
        </Alert>
      ) : null}
      {items.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{t.noOperations}</p>
      ) : (
        <div className="rounded-lg border border-line bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <SortHead label={t.colType} sortKey="kind" sort={sort} onSort={onSort} />
                <SortHead label={t.colDate} sortKey="date" sort={sort} onSort={onSort} />
                <SortHead label={t.colDocument} sortKey="doc" sort={sort} onSort={onSort} />
                <SortHead label={t.colProduct} sortKey="product" sort={sort} onSort={onSort} />
                <SortHead label={t.colQty} sortKey="qty" sort={sort} onSort={onSort} align="right" />
                <SortHead label={t.colAmount} sortKey="amount" sort={sort} onSort={onSort} align="right" />
                <TableHead className="w-10">
                  <span className="sr-only">{t.colActions}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((item) => {
                const typeBadge =
                  item.kind === 'receipt' ? (
                    <Badge variant="outline">{t.typeReceipt}</Badge>
                  ) : item.kind === 'sale' ? (
                    <Badge>{t.typeSale}</Badge>
                  ) : (
                    <Badge variant={item.restock === 1 ? 'secondary' : 'destructive'}>{t.typeReturn}</Badge>
                  )
                const row = (
                  <TableRow
                    key={item.kind === 'sale' ? undefined : item.key}
                    className={item.kind === 'sale' ? 'cursor-pointer hover:bg-muted/60' : undefined}
                    onClick={
                      item.kind === 'sale'
                        ? () => setExpandedId(expandedId === item.saleItemId ? null : item.saleItemId)
                        : undefined
                    }
                  >
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {typeBadge}
                        {item.kind === 'return' ? (
                          <span className="text-[11px] text-muted-foreground">
                            {item.restock === 1 ? t.toLot : t.scrapped}
                          </span>
                        ) : null}
                        {item.kind === 'sale' && item.shortfallQty > 0 ? (
                          <Badge variant="destructive">{interpolate(t.shortfallBadge, { n: item.shortfallQty })}</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatDate(item.date, lang)}</TableCell>
                    <TableCell className="tabular-nums">{item.doc}</TableCell>
                    <TableCell className="font-medium">{item.product}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(item.qty, lang)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRub(item.amount, lang)}</TableCell>
                    <TableCell className="w-10 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={interpolate(t.deleteAria, {
                          product: item.product,
                          date: formatDate(item.date, lang),
                        })}
                        onClick={(event) => {
                          event.stopPropagation()
                          openDelete(deleteTargetOf(item))
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                )
                if (item.kind !== 'sale') return row
                return (
                  <Fragment key={item.key}>
                    {row}
                    {expandedId === item.saleItemId ? (
                      <TableRow>
                        <TableCell colSpan={7} className="p-0 whitespace-normal">
                          <SaleDetail saleItemId={item.saleItemId} lang={lang} t={t} />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
          <PaginationBar
            page={page}
            pageCount={pageCount}
            start={start}
            end={end}
            total={total}
            onPageChange={setPage}
            lang={lang}
            t={t}
          />
        </div>
      )}

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !activeDelete?.isPending) setPendingDelete(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.deleteTitle}</DialogTitle>
            <DialogDescription>
              {pendingDelete
                ? interpolate(deleteWarningOf(pendingDelete.kind, t), {
                    date: formatDate(pendingDelete.date, lang),
                    product: pendingDelete.product,
                    doc: pendingDelete.doc,
                  })
                : null}
            </DialogDescription>
          </DialogHeader>
          {activeDelete?.isError ? <ErrorAlert message={activeDelete.error.message} t={t} /> : null}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={activeDelete?.isPending} />}>
              {t.cancel}
            </DialogClose>
            <Button type="button" variant="destructive" disabled={activeDelete?.isPending} onClick={confirmDelete}>
              {activeDelete?.isPending ? t.deleting : t.deleteConfirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

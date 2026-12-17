import { type StockRow, useStock } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { PaginationBar } from '@/components/PaginationBar'
import { SortHead } from '@/components/SortHead'
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatDate, formatNumber, formatRub, type Lang } from '@/i18n'
import { usePagination } from '@/lib/pagination'
import { type SortValue, sortRows, useSort } from '@/lib/sort'

type StockKey = 'product' | 'received_at' | 'qty_left' | 'unit_cost_rub' | 'value_rub'

const stockValue = (row: StockRow, key: StockKey): SortValue => (key === 'product' ? row.product : row[key])

export function StockTable({ lang, t }: { lang: Lang; t: Dictionary }) {
  const stock = useStock()
  const { sort, toggleSort } = useSort<StockKey>({ key: 'product', dir: 'asc' })
  const rows = sortRows(stock.data ?? [], sort, stockValue, lang)
  const { pageRows, page, pageCount, start, end, total, setPage } = usePagination(rows)

  if (stock.isPending) return <TableSkeleton rows={3} />
  if (stock.isError) return <ErrorAlert message={stock.error.message} onRetry={() => stock.refetch()} t={t} />
  if (stock.data.length === 0) return <p className="py-4 text-sm text-muted-foreground">{t.noStock}</p>

  const totalValue = stock.data.reduce((acc, lot) => acc + lot.value_rub, 0)
  const totalQty = stock.data.reduce((acc, lot) => acc + lot.qty_left, 0)
  const onSort = (key: StockKey) => {
    toggleSort(key)
    setPage(1)
  }

  return (
    <div className="rounded-lg border border-line bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <SortHead label={t.colProduct} sortKey="product" sort={sort} onSort={onSort} />
            <SortHead label={t.colDate} sortKey="received_at" sort={sort} onSort={onSort} />
            <SortHead label={t.colQty} sortKey="qty_left" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colUnitCost} sortKey="unit_cost_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colValue} sortKey="value_rub" sort={sort} onSort={onSort} align="right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.map((lot) => (
            <TableRow key={lot.receipt_item_id}>
              <TableCell className="font-medium">{lot.product}</TableCell>
              <TableCell className="tabular-nums">{formatDate(lot.received_at, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(lot.qty_left, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(lot.unit_cost_rub, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(lot.value_rub, lang)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2} className="font-medium">
              {t.detailTotals}
            </TableCell>
            <TableCell className="text-right tabular-nums font-medium">{formatNumber(totalQty, lang)}</TableCell>
            <TableCell />
            <TableCell className="text-right tabular-nums font-medium">{formatRub(totalValue, lang)}</TableCell>
          </TableRow>
        </TableFooter>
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
  )
}

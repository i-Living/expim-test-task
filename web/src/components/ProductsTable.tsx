import { type Period, type ProductRow, useProducts } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { PaginationBar } from '@/components/PaginationBar'
import { SortHead } from '@/components/SortHead'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatMargin, formatNumber, formatRub, type Lang } from '@/i18n'
import { usePagination } from '@/lib/pagination'
import { type SortValue, sortRows, useSort } from '@/lib/sort'
import { cn } from '@/lib/utils'

type ProductKey =
  'name' | 'revenue_rub' | 'cogs_rub' | 'expenses_rub' | 'profit_rub' | 'margin' | 'stock_qty' | 'stock_value_rub'

const productValue = (row: ProductRow, key: ProductKey): SortValue => (key === 'name' ? row.name : row[key])

export function ProductsTable({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const products = useProducts(period)
  const { sort, toggleSort } = useSort<ProductKey>({ key: 'profit_rub', dir: 'desc' })
  const rows = sortRows(products.data ?? [], sort, productValue, lang)
  const { pageRows, page, pageCount, start, end, total, setPage } = usePagination(rows, {
    resetKey: `${period.from}|${period.to}|${period.marketplace}`,
  })

  if (products.isPending) return <TableSkeleton rows={2} />
  if (products.isError) {
    return <ErrorAlert message={products.error.message} onRetry={() => products.refetch()} t={t} />
  }
  if (products.data.length === 0) return <p className="py-4 text-sm text-muted-foreground">{t.noData}</p>

  const onSort = (key: ProductKey) => {
    toggleSort(key)
    setPage(1)
  }

  return (
    <div className="rounded-lg border border-line bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <SortHead label={t.colProduct} sortKey="name" sort={sort} onSort={onSort} />
            <SortHead label={t.colRevenue} sortKey="revenue_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colCogs} sortKey="cogs_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colExpenses} sortKey="expenses_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colProfit} sortKey="profit_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colMargin} sortKey="margin" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colStockQty} sortKey="stock_qty" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colStockValue} sortKey="stock_value_rub" sort={sort} onSort={onSort} align="right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.map((product) => (
            <TableRow key={product.product_id}>
              <TableCell className="font-medium">
                {product.name}
                <span className="ml-2 text-[11px] tracking-wide text-muted-foreground">{product.sku}</span>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(product.revenue_rub, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(product.cogs_rub, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(product.expenses_rub, lang)}</TableCell>
              <TableCell
                className={cn(
                  'text-right tabular-nums font-medium',
                  product.profit_rub < 0 ? 'text-negative' : 'text-positive',
                )}
              >
                {formatRub(product.profit_rub, lang)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMargin(product.margin, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(product.stock_qty, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(product.stock_value_rub, lang)}</TableCell>
            </TableRow>
          ))}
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
  )
}

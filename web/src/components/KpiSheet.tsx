import { Fragment, type ReactNode, useState } from 'react'
import type { SaleRow } from '@/api'
import { type Period, useSales } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { PaginationBar } from '@/components/PaginationBar'
import { SaleDetail } from '@/components/SaleDetail'
import { SortHead } from '@/components/SortHead'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatDate, formatMargin, formatNumber, formatRub, type Lang, marketplaceName } from '@/i18n'
import { usePagination } from '@/lib/pagination'
import { type SortValue, sortRows, useSort } from '@/lib/sort'
import { cn } from '@/lib/utils'

export type KpiMetric = 'revenue' | 'cogs' | 'expenses' | 'profit' | 'margin'

type SaleSortKey =
  | 'sold_at'
  | 'product'
  | 'marketplace'
  | 'sold_qty'
  | 'unit_price_rub'
  | 'revenue_rub'
  | 'cogs_rub'
  | 'commission_rub'
  | 'logistics_rub'
  | 'advertising_rub'
  | 'fee_refund_rub'
  | 'expenses_rub'
  | 'profit_rub'
  | 'margin'

type KpiColumn = { label: string; key: SaleSortKey; numeric?: boolean }

const columnsFor = (metric: KpiMetric, t: Dictionary): KpiColumn[] => {
  switch (metric) {
    case 'revenue':
      return [
        { label: t.colDate, key: 'sold_at' },
        { label: t.colProduct, key: 'product' },
        { label: t.colMarketplace, key: 'marketplace' },
        { label: t.colQty, key: 'sold_qty', numeric: true },
        { label: t.colUnitPrice, key: 'unit_price_rub', numeric: true },
        { label: t.colRevenue, key: 'revenue_rub', numeric: true },
      ]
    case 'cogs':
      return [
        { label: t.colDate, key: 'sold_at' },
        { label: t.colProduct, key: 'product' },
        { label: t.colMarketplace, key: 'marketplace' },
        { label: t.colQty, key: 'sold_qty', numeric: true },
        { label: t.colCogs, key: 'cogs_rub', numeric: true },
      ]
    case 'expenses':
      return [
        { label: t.colDate, key: 'sold_at' },
        { label: t.colProduct, key: 'product' },
        { label: t.colMarketplace, key: 'marketplace' },
        { label: t.colCommission, key: 'commission_rub', numeric: true },
        { label: t.colLogistics, key: 'logistics_rub', numeric: true },
        { label: t.colAdvertising, key: 'advertising_rub', numeric: true },
        { label: t.colFeeRefund, key: 'fee_refund_rub', numeric: true },
        { label: t.colExpenses, key: 'expenses_rub', numeric: true },
      ]
    case 'profit':
      return [
        { label: t.colDate, key: 'sold_at' },
        { label: t.colProduct, key: 'product' },
        { label: t.colMarketplace, key: 'marketplace' },
        { label: t.colRevenue, key: 'revenue_rub', numeric: true },
        { label: t.colCogs, key: 'cogs_rub', numeric: true },
        { label: t.colExpenses, key: 'expenses_rub', numeric: true },
        { label: t.colProfit, key: 'profit_rub', numeric: true },
      ]
    case 'margin':
      return [
        { label: t.colDate, key: 'sold_at' },
        { label: t.colProduct, key: 'product' },
        { label: t.colMarketplace, key: 'marketplace' },
        { label: t.colProfit, key: 'profit_rub', numeric: true },
        { label: t.colRevenue, key: 'revenue_rub', numeric: true },
        { label: t.colMargin, key: 'margin', numeric: true },
      ]
  }
}

const saleValue = (row: SaleRow, key: SaleSortKey): SortValue => row[key]

export function KpiSheet({
  metric,
  period,
  lang,
  t,
}: {
  metric: KpiMetric
  period: Period
  lang: Lang
  t: Dictionary
}) {
  const sales = useSales(period)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const { sort, toggleSort } = useSort<SaleSortKey>({ key: 'sold_at', dir: 'asc' })
  const columns = columnsFor(metric, t)
  const rows = sortRows(sales.data ?? [], sort, saleValue, lang)
  const { pageRows, page, pageCount, start, end, total, setPage } = usePagination(rows, {
    resetKey: `${period.from}|${period.to}|${period.marketplace}`,
  })

  const cellsFor = (row: SaleRow): ReactNode[] => {
    const textCell = (content: ReactNode, className?: string) => <TableCell className={className}>{content}</TableCell>
    const moneyCell = (value: number, className?: string) =>
      textCell(formatRub(value, lang), cn('text-right tabular-nums', className))
    const numberCell = (value: number) => textCell(formatNumber(value, lang), 'text-right tabular-nums')
    const dateCell = () => textCell(formatDate(row.sold_at, lang), 'whitespace-nowrap tabular-nums')
    const productCell = () => textCell(row.product, 'font-medium')
    const marketplaceCell = () =>
      textCell(marketplaceName(row.marketplace, t), row.marketplace === 'ozon' ? 'text-ozon' : 'text-wb')

    switch (metric) {
      case 'revenue':
        return [
          dateCell(),
          productCell(),
          marketplaceCell(),
          numberCell(row.sold_qty),
          moneyCell(row.unit_price_rub),
          moneyCell(row.revenue_rub),
        ]
      case 'cogs':
        return [dateCell(), productCell(), marketplaceCell(), numberCell(row.sold_qty), moneyCell(row.cogs_rub)]
      case 'expenses':
        return [
          dateCell(),
          productCell(),
          marketplaceCell(),
          moneyCell(row.commission_rub),
          moneyCell(row.logistics_rub),
          moneyCell(row.advertising_rub),
          textCell(
            row.fee_refund_rub > 0 ? `−${formatRub(row.fee_refund_rub, lang)}` : '—',
            'text-right tabular-nums text-muted-foreground',
          ),
          moneyCell(row.expenses_rub),
        ]
      case 'profit':
        return [
          dateCell(),
          productCell(),
          marketplaceCell(),
          moneyCell(row.revenue_rub),
          moneyCell(row.cogs_rub),
          moneyCell(row.expenses_rub),
          moneyCell(row.profit_rub, row.profit_rub < 0 ? 'text-negative' : 'text-positive'),
        ]
      case 'margin':
        return [
          dateCell(),
          productCell(),
          marketplaceCell(),
          moneyCell(row.profit_rub, row.profit_rub < 0 ? 'text-negative' : 'text-positive'),
          moneyCell(row.revenue_rub),
          textCell(formatMargin(row.margin, lang), 'text-right tabular-nums'),
        ]
    }
  }

  const onSort = (key: SaleSortKey) => {
    toggleSort(key)
    setPage(1)
  }

  return (
    <div className="px-5 pt-3 pb-5">
      {sales.isPending ? (
        <TableSkeleton rows={4} />
      ) : sales.isError ? (
        <ErrorAlert message={sales.error.message} onRetry={() => sales.refetch()} t={t} />
      ) : sales.data.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{t.noData}</p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((column) => (
                  <SortHead
                    key={column.key}
                    label={column.label}
                    sortKey={column.key}
                    sort={sort}
                    onSort={onSort}
                    align={column.numeric ? 'right' : 'left'}
                  />
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((row) => (
                <Fragment key={row.sale_item_id}>
                  <TableRow
                    className="cursor-pointer hover:bg-muted/60"
                    onClick={() => setExpandedId(expandedId === row.sale_item_id ? null : row.sale_item_id)}
                  >
                    {cellsFor(row)}
                  </TableRow>
                  {expandedId === row.sale_item_id ? (
                    <TableRow>
                      <TableCell colSpan={columns.length} className="p-0 whitespace-normal">
                        <SaleDetail saleItemId={row.sale_item_id} lang={lang} t={t} />
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              ))}
            </TableBody>
          </Table>
          <PaginationBar
            className="-mx-5 mt-3 px-5"
            page={page}
            pageCount={pageCount}
            start={start}
            end={end}
            total={total}
            onPageChange={setPage}
            lang={lang}
            t={t}
          />
        </>
      )}
    </div>
  )
}

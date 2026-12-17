import { Fragment, type ReactNode, useState } from 'react'
import type { SaleRow } from '@/api'
import { type Period, useSales } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { SaleDetail } from '@/components/SaleDetail'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatDate, formatMargin, formatNumber, formatRub, type Lang, marketplaceName } from '@/i18n'
import { cn } from '@/lib/utils'

export type KpiMetric = 'revenue' | 'cogs' | 'expenses' | 'profit' | 'margin'

const columnsFor = (metric: KpiMetric, t: Dictionary): string[] => {
  switch (metric) {
    case 'revenue':
      return [t.colDate, t.colProduct, t.colMarketplace, t.colQty, t.colUnitPrice, t.colRevenue]
    case 'cogs':
      return [t.colDate, t.colProduct, t.colMarketplace, t.colQty, t.colCogs]
    case 'expenses':
      return [
        t.colDate,
        t.colProduct,
        t.colMarketplace,
        t.colCommission,
        t.colLogistics,
        t.colAdvertising,
        t.colFeeRefund,
        t.colExpenses,
      ]
    case 'profit':
      return [t.colDate, t.colProduct, t.colMarketplace, t.colRevenue, t.colCogs, t.colExpenses, t.colProfit]
    case 'margin':
      return [t.colDate, t.colProduct, t.colMarketplace, t.colProfit, t.colRevenue, t.colMargin]
  }
}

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
  const columns = columnsFor(metric, t)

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

  return (
    <div className="px-4 pb-6">
      {sales.isPending ? (
        <TableSkeleton rows={4} />
      ) : sales.isError ? (
        <ErrorAlert message={sales.error.message} onRetry={() => sales.refetch()} t={t} />
      ) : sales.data.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{t.noData}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column, index) => (
                <TableHead key={column} className={index >= 3 ? 'text-right' : undefined}>
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.data.map((row) => (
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
      )}
    </div>
  )
}

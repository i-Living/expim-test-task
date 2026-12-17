import { type Period, useMarketplaces } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatMargin, formatRub, type Lang } from '@/i18n'
import { cn } from '@/lib/utils'

export function MarketplacesTable({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const marketplaces = useMarketplaces(period)

  if (marketplaces.isPending) return <TableSkeleton rows={2} />
  if (marketplaces.isError) {
    return <ErrorAlert message={marketplaces.error.message} onRetry={() => marketplaces.refetch()} t={t} />
  }
  if (marketplaces.data.marketplaces.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">{t.noData}</p>
  }

  const part = (breakdown: Record<string, number>, kind: string): string =>
    breakdown[kind] === undefined ? '—' : formatRub(breakdown[kind], lang)

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.colMarketplace}</TableHead>
            <TableHead className="text-right">{t.colRevenue}</TableHead>
            <TableHead className="text-right">{t.colCogs}</TableHead>
            <TableHead className="text-right">{t.colExpenses}</TableHead>
            <TableHead className="text-right">{t.colProfit}</TableHead>
            <TableHead className="text-right">{t.colMargin}</TableHead>
            <TableHead className="text-right">{t.colCommission}</TableHead>
            <TableHead className="text-right">{t.colLogistics}</TableHead>
            <TableHead className="text-right">{t.colAdvertising}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {marketplaces.data.marketplaces.map((row) => (
            <TableRow key={row.code}>
              <TableCell className={cn('font-medium', row.code === 'ozon' ? 'text-ozon' : 'text-wb')}>
                {row.name}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(row.revenue_rub, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(row.cogs_rub, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatRub(row.expenses_rub, lang)}</TableCell>
              <TableCell
                className={cn(
                  'text-right tabular-nums font-medium',
                  row.profit_rub < 0 ? 'text-negative' : 'text-positive',
                )}
              >
                {formatRub(row.profit_rub, lang)}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMargin(row.margin, lang)}</TableCell>
              <TableCell className="text-right tabular-nums">{part(row.expense_breakdown, 'commission')}</TableCell>
              <TableCell className="text-right tabular-nums">{part(row.expense_breakdown, 'logistics')}</TableCell>
              <TableCell className="text-right tabular-nums">{part(row.expense_breakdown, 'advertising')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

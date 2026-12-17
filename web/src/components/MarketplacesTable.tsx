import { type MarketplacesResponse, type Period, useMarketplaces } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { PaginationBar } from '@/components/PaginationBar'
import { SortHead } from '@/components/SortHead'
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatMargin, formatRub, type Lang } from '@/i18n'
import { usePagination } from '@/lib/pagination'
import { type SortValue, sortRows, useSort } from '@/lib/sort'
import { cn } from '@/lib/utils'

type MarketplaceRow = MarketplacesResponse['marketplaces'][number]

type MarketplaceKey =
  | 'name'
  | 'revenue_rub'
  | 'cogs_rub'
  | 'expenses_rub'
  | 'profit_rub'
  | 'margin'
  | 'commission'
  | 'logistics'
  | 'advertising'

const marketplaceValue = (row: MarketplaceRow, key: MarketplaceKey): SortValue => {
  if (key === 'name') return row.name
  if (key === 'commission' || key === 'logistics' || key === 'advertising') return row.expense_breakdown[key] ?? null
  return row[key]
}

export function MarketplacesTable({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const marketplaces = useMarketplaces(period)
  const { sort, toggleSort } = useSort<MarketplaceKey>({ key: 'name', dir: 'asc' })
  const rows = sortRows(marketplaces.data?.marketplaces ?? [], sort, marketplaceValue, lang)
  const { pageRows, page, pageCount, start, end, total, setPage } = usePagination(rows, {
    resetKey: `${period.from}|${period.to}|${period.marketplace}`,
  })

  if (marketplaces.isPending) return <TableSkeleton rows={2} />
  if (marketplaces.isError) {
    return <ErrorAlert message={marketplaces.error.message} onRetry={() => marketplaces.refetch()} t={t} />
  }
  if (marketplaces.data.marketplaces.length === 0) {
    return <p className="py-4 text-sm text-muted-foreground">{t.noData}</p>
  }

  const part = (breakdown: Record<string, number>, kind: string): string =>
    breakdown[kind] === undefined ? '—' : formatRub(breakdown[kind], lang)

  const onSort = (key: MarketplaceKey) => {
    toggleSort(key)
    setPage(1)
  }

  return (
    <div className="rounded-lg border border-line bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <SortHead label={t.colMarketplace} sortKey="name" sort={sort} onSort={onSort} />
            <SortHead label={t.colRevenue} sortKey="revenue_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colCogs} sortKey="cogs_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colExpenses} sortKey="expenses_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colProfit} sortKey="profit_rub" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colMargin} sortKey="margin" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colCommission} sortKey="commission" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colLogistics} sortKey="logistics" sort={sort} onSort={onSort} align="right" />
            <SortHead label={t.colAdvertising} sortKey="advertising" sort={sort} onSort={onSort} align="right" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.map((row) => (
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

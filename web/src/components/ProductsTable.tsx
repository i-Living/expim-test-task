import { type Period, useProducts } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatMargin, formatNumber, formatRub, type Lang } from '@/i18n'
import { cn } from '@/lib/utils'

export function ProductsTable({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const products = useProducts(period)

  if (products.isPending) return <TableSkeleton rows={2} />
  if (products.isError) {
    return <ErrorAlert message={products.error.message} onRetry={() => products.refetch()} t={t} />
  }
  if (products.data.length === 0) return <p className="py-4 text-sm text-muted-foreground">{t.noData}</p>

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.colProduct}</TableHead>
            <TableHead className="text-right">{t.colRevenue}</TableHead>
            <TableHead className="text-right">{t.colCogs}</TableHead>
            <TableHead className="text-right">{t.colExpenses}</TableHead>
            <TableHead className="text-right">{t.colProfit}</TableHead>
            <TableHead className="text-right">{t.colMargin}</TableHead>
            <TableHead className="text-right">{t.colStockQty}</TableHead>
            <TableHead className="text-right">{t.colStockValue}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.data.map((product) => (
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
    </div>
  )
}

import { useStock } from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type Dictionary, formatDate, formatNumber, formatRub, type Lang } from '@/i18n'

export function StockTable({ lang, t }: { lang: Lang; t: Dictionary }) {
  const stock = useStock()

  if (stock.isPending) return <TableSkeleton rows={3} />
  if (stock.isError) return <ErrorAlert message={stock.error.message} onRetry={() => stock.refetch()} t={t} />
  if (stock.data.length === 0) return <p className="py-4 text-sm text-muted-foreground">{t.noStock}</p>

  const totalValue = stock.data.reduce((total, lot) => total + lot.value_rub, 0)
  const totalQty = stock.data.reduce((total, lot) => total + lot.qty_left, 0)

  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t.colProduct}</TableHead>
            <TableHead>{t.colDate}</TableHead>
            <TableHead className="text-right">{t.colQty}</TableHead>
            <TableHead className="text-right">{t.colUnitCost}</TableHead>
            <TableHead className="text-right">{t.colValue}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {stock.data.map((lot) => (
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
    </div>
  )
}

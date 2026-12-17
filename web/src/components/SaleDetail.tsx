import { useSaleDetail } from '@/api'
import { ErrorAlert } from '@/components/Feedback'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { type Dictionary, formatDate, formatMargin, formatRub, interpolate, type Lang, marketplaceName } from '@/i18n'
import { cn } from '@/lib/utils'

const kindLabel = (kind: string, t: Dictionary): string => {
  if (kind === 'commission') return t.colCommission
  if (kind === 'logistics') return t.colLogistics
  if (kind === 'advertising') return t.colAdvertising
  return t.colOther
}

export function SaleDetail({ saleItemId, lang, t }: { saleItemId: number; lang: Lang; t: Dictionary }) {
  const query = useSaleDetail(saleItemId)

  if (query.isPending) return <Skeleton className="m-3 h-28 w-auto" />
  if (query.isError) {
    return (
      <div className="p-3">
        <ErrorAlert message={query.error.message} onRetry={() => query.refetch()} t={t} />
      </div>
    )
  }
  const detail = query.data

  return (
    <div className="grid gap-4 border-l-2 border-primary/50 bg-card px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-medium">{detail.product}</span>
        <span className="text-muted-foreground">
          {formatDate(detail.sold_at, lang)} · {detail.sale_doc ?? 'manual'} ·{' '}
          <span className={detail.marketplace === 'ozon' ? 'text-ozon' : 'text-wb'}>
            {marketplaceName(detail.marketplace, t)}
          </span>
        </span>
        <span className="tabular-nums">
          {detail.qty} × {formatRub(detail.unit_price_rub, lang)}
        </span>
        {detail.shortfall_qty > 0 ? (
          <Badge variant="destructive">{interpolate(t.shortfallBadge, { n: detail.shortfall_qty })}</Badge>
        ) : null}
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <div>
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {t.detailAllocations}
          </h4>
          {detail.allocations.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t.noAllocations}</p>
          ) : (
            <table className="w-full text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 text-left font-medium">{t.colDate}</th>
                  <th className="py-1 text-right font-medium">{t.colQty}</th>
                  <th className="py-1 text-right font-medium">{t.colUnitCost}</th>
                  <th className="py-1 text-right font-medium">{t.colAmount}</th>
                </tr>
              </thead>
              <tbody>
                {detail.allocations.map((allocation) => (
                  <tr key={allocation.receipt_item_id} className="border-t border-line/70">
                    <td className="py-1">{formatDate(allocation.received_at, lang)}</td>
                    <td className="py-1 text-right">{allocation.qty}</td>
                    <td className="py-1 text-right">{formatRub(allocation.unit_cost_rub, lang)}</td>
                    <td className="py-1 text-right">{formatRub(allocation.amount_rub, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div>
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {t.detailExpenses}
          </h4>
          {detail.expenses.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t.noExpenses}</p>
          ) : (
            <ul className="grid gap-1 text-xs tabular-nums">
              {detail.expenses.map((expense) => (
                <li key={expense.kind} className="flex justify-between gap-3 border-t border-line/70 py-1">
                  <span>{kindLabel(expense.kind, t)}</span>
                  <span>{formatRub(expense.amount_rub, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {t.detailReturns}
          </h4>
          {detail.returns.length === 0 ? (
            <p className="text-xs text-muted-foreground">{t.noReturns}</p>
          ) : (
            <ul className="grid gap-2 text-xs tabular-nums">
              {detail.returns.map((item) => (
                <li key={item.id} className="grid gap-1 border-t border-line/70 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {formatDate(item.returned_at, lang)} · {interpolate(t.pieces, { n: item.qty })}
                    </span>
                    <Badge variant={item.restock === 1 ? 'secondary' : 'destructive'}>
                      {item.restock === 1 ? t.toLot : t.scrapped}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-x-3 text-muted-foreground">
                    <span>
                      {t.labelRefund}: {formatRub(item.refund_rub, lang)}
                    </span>
                    <span>
                      {t.labelFeeRefund}: {formatRub(item.fee_refund_rub, lang)}
                    </span>
                  </div>
                  {item.lots.map((lot) => (
                    <span key={lot.receipt_item_id} className="text-muted-foreground">
                      {interpolate(t.lotBadge, { date: formatDate(lot.received_at, lang), qty: lot.qty })}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-2 text-xs tabular-nums">
        <span>
          {t.colRevenue}: <b>{formatRub(detail.totals.revenue_rub, lang)}</b>
        </span>
        <span>
          {t.colCogs}: <b>{formatRub(detail.totals.cogs_rub, lang)}</b>
        </span>
        <span>
          {t.colExpenses}: <b>{formatRub(detail.totals.expenses_rub, lang)}</b>
        </span>
        <span>
          {t.colProfit}:{' '}
          <b className={cn(detail.totals.profit_rub < 0 ? 'text-negative' : 'text-positive')}>
            {formatRub(detail.totals.profit_rub, lang)}
          </b>
        </span>
        <span>
          {t.colMargin}: <b>{formatMargin(detail.totals.margin, lang)}</b>
        </span>
      </div>
    </div>
  )
}

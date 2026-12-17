import { useState } from 'react'
import { type Period, useSummary } from '@/api'
import { ErrorAlert } from '@/components/Feedback'
import { type KpiMetric, KpiSheet } from '@/components/KpiSheet'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { type Dictionary, formatMargin, formatRub, type Lang } from '@/i18n'
import { cn } from '@/lib/utils'

const skeletonKeys = ['kpi-1', 'kpi-2', 'kpi-3', 'kpi-4', 'kpi-5', 'kpi-6']

export function KpiBar({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const summary = useSummary(period)
  const [metric, setMetric] = useState<KpiMetric | null>(null)

  if (summary.isPending) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {skeletonKeys.map((key) => (
          <Skeleton key={key} className="h-28 w-full" />
        ))}
      </div>
    )
  }
  if (summary.isError) {
    return <ErrorAlert message={summary.error.message} onRetry={() => summary.refetch()} t={t} />
  }

  const data = summary.data
  const figures: { key: KpiMetric; label: string; value: string; definition: string; tone?: string }[] = [
    { key: 'revenue', label: t.revenue, value: formatRub(data.revenue_rub, lang), definition: t.revenueDef },
    { key: 'cogs', label: t.cogs, value: formatRub(data.cogs_rub, lang), definition: t.cogsDef },
    { key: 'expenses', label: t.expenses, value: formatRub(data.expenses_rub, lang), definition: t.expensesDef },
    {
      key: 'profit',
      label: t.profit,
      value: formatRub(data.profit_rub, lang),
      definition: t.profitDef,
      tone: data.profit_rub < 0 ? 'text-negative' : 'text-positive',
    },
    {
      key: 'margin',
      label: t.margin,
      value: formatMargin(data.margin, lang),
      definition: t.marginDef,
      tone: data.margin !== null && data.margin < 0 ? 'text-negative' : undefined,
    },
  ]

  const scrollToStock = () => {
    document.getElementById('stock')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const sheetTitle =
    metric === 'revenue'
      ? t.sheetRevenue
      : metric === 'cogs'
        ? t.sheetCogs
        : metric === 'expenses'
          ? t.sheetExpenses
          : metric === 'profit'
            ? t.sheetProfit
            : t.sheetMargin

  return (
    <>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-6">
        {figures.map((figure) => (
          <button
            key={figure.key}
            type="button"
            onClick={() => setMetric(figure.key)}
            className="group flex flex-col items-start gap-1 bg-card px-4 py-4 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {figure.label}
            </span>
            <span className={cn('font-display text-2xl leading-tight tabular-nums', figure.tone)}>{figure.value}</span>
            <span className="text-[11px] leading-snug text-muted-foreground">{figure.definition}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={scrollToStock}
          className="group flex flex-col items-start gap-1 bg-card px-4 py-4 text-left transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t.stock}</span>
          <span className="font-display text-2xl leading-tight tabular-nums">
            {formatRub(data.stock_value_rub, lang)}
          </span>
          <span className="text-[11px] leading-snug text-muted-foreground">{t.stockDef}</span>
        </button>
      </div>

      <Sheet
        open={metric !== null}
        onOpenChange={(open) => {
          if (!open) setMetric(null)
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-4xl">
          <SheetHeader className="border-b border-line pb-3">
            <SheetTitle className="font-display text-xl">{sheetTitle}</SheetTitle>
            <SheetDescription>{t.sheetSubtitle}</SheetDescription>
          </SheetHeader>
          {metric ? <KpiSheet metric={metric} period={period} lang={lang} t={t} /> : null}
        </SheetContent>
      </Sheet>
    </>
  )
}

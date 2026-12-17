import { type Period, useProducts, useReturns, useSales, useStock } from '@/api'
import { type Dictionary, formatDate, formatNumber, interpolate, type Lang, marketplaceName } from '@/i18n'

export function Footer({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const sales = useSales(period)
  const products = useProducts(period)
  const returns = useReturns()
  const stock = useStock()

  const links = [
    { id: 'kpi', label: t.sectionKpi },
    { id: 'products', label: t.sectionProducts },
    { id: 'marketplaces', label: t.sectionMarketplaces },
    { id: 'stock', label: t.sectionStock },
    { id: 'operations', label: t.sectionOperations },
    { id: 'forms', label: t.sectionForms },
  ]
  const channel = period.marketplace === '' ? t.allMarketplaces : marketplaceName(period.marketplace, t)

  const stats =
    sales.data && products.data && returns.data && stock.data
      ? interpolate(t.footerStats, {
          sales: formatNumber(sales.data.length, lang),
          products: formatNumber(products.data.length, lang),
          returns: formatNumber(
            returns.data.filter(
              (row) =>
                row.returned_at >= period.from &&
                row.returned_at <= period.to &&
                (period.marketplace === '' || row.marketplace === period.marketplace),
            ).length,
            lang,
          ),
          lots: formatNumber(stock.data.length, lang),
          qty: formatNumber(
            stock.data.reduce((acc, lot) => acc + lot.qty_left, 0),
            lang,
          ),
        })
      : null

  return (
    <footer className="mt-10 border-t border-line pt-5 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-display text-lg leading-none text-foreground">EXPIM</span>
            <span className="text-[11px] uppercase tracking-[0.18em]">{t.tagline}</span>
          </div>
          <p className="tabular-nums">
            {t.footerScope}: {formatDate(period.from, lang)} — {formatDate(period.to, lang)} · {channel}
          </p>
          {stats ? <p className="tabular-nums">{stats}</p> : null}
        </div>
        <nav aria-label={t.footerNav} className="flex max-w-lg flex-wrap gap-x-4 gap-y-1.5">
          {links.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className="underline decoration-line underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </div>
      <div className="mt-4 grid gap-1 border-t border-line/70 pt-3 text-[11px] leading-relaxed">
        <p>{t.footerFilterTip}</p>
        <p>{t.footerCalcTip}</p>
      </div>
    </footer>
  )
}

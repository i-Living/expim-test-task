import { useState } from 'react'
import { DEFAULT_PERIOD, type Period } from '@/api'
import { Footer } from '@/components/Footer'
import { KpiBar } from '@/components/KpiBar'
import { MarketplacesTable } from '@/components/MarketplacesTable'
import { OperationForms } from '@/components/OperationForms'
import { OperationsFeed } from '@/components/OperationsFeed'
import { PeriodBar } from '@/components/PeriodBar'
import { ProductsTable } from '@/components/ProductsTable'
import { Section } from '@/components/Section'
import { StockTable } from '@/components/StockTable'
import { Button } from '@/components/ui/button'
import { dictionaries, initialLang, type Lang, persistLang } from '@/i18n'

const App = () => {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const [period, setPeriod] = useState<Period>({
    from: DEFAULT_PERIOD.from,
    to: DEFAULT_PERIOD.to,
    marketplace: '',
  })
  const t = dictionaries[lang]

  const setLang = (next: Lang) => {
    setLangState(next)
    persistLang(next)
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-7xl px-5 py-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="font-display text-4xl leading-none tracking-tight">EXPIM</span>
          <span className="hidden h-px w-12 self-center bg-primary sm:block" />
          <span className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{t.tagline}</span>
        </div>
        <div className="flex items-center gap-0.5 rounded-md border border-line bg-card p-0.5">
          {(['ru', 'en'] as const).map((code) => (
            <Button
              key={code}
              type="button"
              size="sm"
              variant={lang === code ? 'default' : 'ghost'}
              onClick={() => setLang(code)}
              className="px-3 uppercase"
            >
              {code}
            </Button>
          ))}
        </div>
      </header>

      <div className="space-y-8">
        <PeriodBar period={period} onChange={setPeriod} t={t} lang={lang} />

        <Section id="kpi" index="01" title={t.sectionKpi} hint={t.sectionKpiHint}>
          <KpiBar period={period} lang={lang} t={t} />
        </Section>

        <Section id="products" index="02" title={t.sectionProducts} hint={t.sectionProductsHint}>
          <ProductsTable period={period} lang={lang} t={t} />
        </Section>

        <Section id="marketplaces" index="03" title={t.sectionMarketplaces} hint={t.sectionMarketplacesHint}>
          <MarketplacesTable period={period} lang={lang} t={t} />
        </Section>

        <Section id="stock" index="04" title={t.sectionStock} hint={t.sectionStockHint}>
          <StockTable lang={lang} t={t} />
        </Section>

        <Section id="operations" index="05" title={t.sectionOperations} hint={t.sectionOperationsHint}>
          <OperationsFeed period={period} lang={lang} t={t} />
        </Section>

        <Section id="forms" index="06" title={t.sectionForms} hint={t.sectionFormsHint}>
          <OperationForms period={period} lang={lang} t={t} />
        </Section>
      </div>

      <Footer period={period} lang={lang} t={t} />
    </div>
  )
}

export default App

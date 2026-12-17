import type { Period } from '@/api'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Dictionary, Lang } from '@/i18n'
import type { MarketplaceCode } from '../../../src/domain/types'

export function PeriodBar({
  period,
  onChange,
  t,
}: {
  period: Period
  onChange: (period: Period) => void
  t: Dictionary
  lang: Lang
}) {
  const items = [
    { value: 'all', label: t.allMarketplaces },
    { value: 'ozon', label: t.ozon },
    { value: 'wb', label: t.wb },
  ]
  const marketplaceValue = period.marketplace === '' ? 'all' : period.marketplace

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-y border-line bg-card/70 px-4 py-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="period-from" className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {t.from}
          </Label>
          <Input
            id="period-from"
            type="date"
            value={period.from}
            onChange={(event) => onChange({ ...period, from: event.target.value })}
            className="w-40 tabular-nums"
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="period-to" className="text-[11px] uppercase tracking-wider text-muted-foreground">
            {t.to}
          </Label>
          <Input
            id="period-to"
            type="date"
            value={period.to}
            onChange={(event) => onChange({ ...period, to: event.target.value })}
            className="w-40 tabular-nums"
          />
        </div>
      </div>
      <div className="grid gap-1">
        <Label htmlFor="period-marketplace" className="text-[11px] uppercase tracking-wider text-muted-foreground">
          {t.marketplace}
        </Label>
        <Select
          items={items}
          value={marketplaceValue}
          onValueChange={(value) => {
            const next = typeof value === 'string' ? value : 'all'
            onChange({ ...period, marketplace: next === 'all' ? '' : (next as MarketplaceCode) })
          }}
        >
          <SelectTrigger id="period-marketplace" className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

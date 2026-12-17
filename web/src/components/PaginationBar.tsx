import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { type Dictionary, formatNumber, interpolate, type Lang } from '@/i18n'
import { cn } from '@/lib/utils'

type PageItem = { key: string; page: number | null }

const visiblePages = (page: number, pageCount: number): PageItem[] => {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => ({ key: `page-${index + 1}`, page: index + 1 }))
  }
  const pages = new Set<number>([1, pageCount, page - 1, page, page + 1])
  if (page <= 3) {
    for (const value of [2, 3, 4]) pages.add(value)
  }
  if (page >= pageCount - 2) {
    for (const value of [pageCount - 3, pageCount - 2, pageCount - 1]) pages.add(value)
  }
  const sorted = [...pages].filter((value) => value >= 1 && value <= pageCount).sort((a, b) => a - b)
  const result: PageItem[] = []
  let previous = 0
  for (const value of sorted) {
    if (previous !== 0 && value - previous > 1) result.push({ key: `gap-${previous}-${value}`, page: null })
    result.push({ key: `page-${value}`, page: value })
    previous = value
  }
  return result
}

export function PaginationBar({
  page,
  pageCount,
  start,
  end,
  total,
  onPageChange,
  lang,
  t,
  className,
}: {
  page: number
  pageCount: number
  start: number
  end: number
  total: number
  onPageChange: (page: number) => void
  lang: Lang
  t: Dictionary
  className?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)

  if (pageCount <= 1) return null

  const commitPage = () => {
    if (draft === null) return
    const parsed = Number.parseInt(draft, 10)
    setDraft(null)
    if (!Number.isNaN(parsed)) onPageChange(parsed)
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-xs text-muted-foreground',
        className,
      )}
    >
      <span className="tabular-nums">
        {interpolate(t.pageRange, {
          from: formatNumber(start + 1, lang),
          to: formatNumber(end, lang),
          total: formatNumber(total, lang),
        })}
      </span>
      <div className="flex flex-wrap items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t.pagePrev}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        {visiblePages(page, pageCount).map(({ key, page: value }) =>
          value === null ? (
            <span key={key} className="px-0.5" aria-hidden>
              …
            </span>
          ) : (
            <Button
              key={key}
              type="button"
              variant={value === page ? 'default' : 'ghost'}
              size="xs"
              className="min-w-6 px-1 tabular-nums"
              aria-label={interpolate(t.pageLabel, { page: value })}
              aria-current={value === page ? 'page' : undefined}
              onClick={() => onPageChange(value)}
            >
              {formatNumber(value, lang)}
            </Button>
          ),
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={t.pageNext}
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRightIcon />
        </Button>
        <form
          className="ml-1 flex items-center gap-1 border-l border-line pl-2"
          onSubmit={(event) => {
            event.preventDefault()
            commitPage()
          }}
        >
          <Input
            aria-label={t.pageInputLabel}
            inputMode="numeric"
            value={draft ?? String(page)}
            onChange={(event) => setDraft(event.target.value.replace(/\D/g, ''))}
            onBlur={commitPage}
            className="h-6 w-12 px-1.5 text-center text-xs tabular-nums"
          />
          <Button type="submit" variant="ghost" size="xs" className="px-1.5">
            {t.pageGo}
          </Button>
        </form>
      </div>
    </div>
  )
}

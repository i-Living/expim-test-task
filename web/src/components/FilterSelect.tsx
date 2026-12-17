import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { Dictionary } from '@/i18n'

export type FilterOption = { value: string; label: string }

export function FilterSelect({
  id,
  options,
  value,
  onValueChange,
  t,
  contentClassName,
}: {
  id: string
  options: FilterOption[]
  value: string
  onValueChange: (value: string) => void
  t: Dictionary
  contentClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = options.find((option) => option.value === value)

  const needle = query.trim().toLowerCase()
  const filtered = needle === '' ? options : options.filter((option) => option.label.toLowerCase().includes(needle))

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery('')
  }

  const choose = (next: string) => {
    onValueChange(next)
    changeOpen(false)
  }

  return (
    <Select
      open={open}
      onOpenChange={changeOpen}
      items={options}
      value={value}
      onValueChange={(next) => {
        if (typeof next === 'string') choose(next)
      }}
    >
      <Tooltip>
        <TooltipTrigger render={<SelectTrigger id={id} className="w-full" />}>
          <SelectValue />
        </TooltipTrigger>
        {selected ? <TooltipContent>{selected.label}</TooltipContent> : null}
      </Tooltip>
      <SelectContent
        className={contentClassName}
        header={
          <div className="sticky top-0 z-20 border-b border-line bg-popover p-1.5">
            <Input
              aria-label={t.filterPlaceholder}
              placeholder={t.filterPlaceholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                event.stopPropagation()
                if (event.key === 'Enter') {
                  event.preventDefault()
                  const first = filtered[0]
                  if (first) choose(first.value)
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  changeOpen(false)
                }
              }}
              className="h-7 text-xs"
            />
          </div>
        }
      >
        {filtered.length === 0 ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">{t.noOptions}</p>
        ) : (
          filtered.map((option) => (
            <Tooltip key={option.value}>
              <TooltipTrigger data-slot="select-item" render={<SelectItem value={option.value} />}>
                {option.label}
              </TooltipTrigger>
              <TooltipContent>{option.label}</TooltipContent>
            </Tooltip>
          ))
        )}
      </SelectContent>
    </Select>
  )
}

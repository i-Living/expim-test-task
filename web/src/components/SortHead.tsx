import { TableHead } from '@/components/ui/table'
import type { SortState } from '@/lib/sort'
import { cn } from '@/lib/utils'

export function SortHead<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align = 'left',
}: {
  label: string
  sortKey: K
  sort: SortState<K>
  onSort: (key: K) => void
  align?: 'left' | 'right'
}) {
  const active = sort.key === sortKey
  return (
    <TableHead
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={align === 'right' ? 'text-right' : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          'inline-flex w-full items-center gap-1 rounded-sm font-medium hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
          align === 'right' && 'justify-end',
        )}
      >
        {label}
        <span
          aria-hidden
          className={cn('text-[9px] leading-none', active ? 'text-foreground' : 'text-muted-foreground/40')}
        >
          {active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </TableHead>
  )
}

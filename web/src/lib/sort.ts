import { useState } from 'react'

export type SortDir = 'asc' | 'desc'

export type SortState<K extends string> = { key: K; dir: SortDir }

export type SortValue = string | number | null

export const useSort = <K extends string>(initial: SortState<K>) => {
  const [sort, setSort] = useState<SortState<K>>(initial)
  const toggleSort = (key: K) =>
    setSort((current): SortState<K> => {
      if (current.key !== key) return { key, dir: 'asc' }
      return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
    })
  return { sort, toggleSort }
}

export const sortRows = <T, K extends string>(
  rows: readonly T[],
  sort: SortState<K>,
  pick: (row: T, key: K) => SortValue,
  locale?: string,
): T[] => {
  const factor = sort.dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const left = pick(a, sort.key)
    const right = pick(b, sort.key)
    if (left === null && right === null) return 0
    if (left === null) return 1
    if (right === null) return -1
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * factor
    return String(left).localeCompare(String(right), locale) * factor
  })
}

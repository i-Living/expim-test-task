import { useState } from 'react'

export const PAGE_SIZE = 10

export const usePagination = <T>(rows: readonly T[], options?: { pageSize?: number; resetKey?: string }) => {
  const pageSize = options?.pageSize ?? PAGE_SIZE
  const resetKey = options?.resetKey
  const [state, setState] = useState<{ key: string | undefined; page: number }>({ key: resetKey, page: 1 })

  const total = rows.length
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const page = state.key === resetKey ? Math.min(state.page, pageCount) : 1
  const start = (page - 1) * pageSize
  const end = Math.min(start + pageSize, total)
  const setPage = (next: number) => setState({ key: resetKey, page: Math.min(Math.max(1, next), pageCount) })

  return { page, pageCount, start, end, total, pageRows: rows.slice(start, end), setPage }
}

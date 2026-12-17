import { domainError } from './errors'

export const DEFAULT_PERIOD = { from: '2026-12-01', to: '2026-12-31' } as const

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export const isValidDate = (value: string): boolean => {
  if (!DATE_PATTERN.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export const assertValidDate = (value: string, field = 'date'): void => {
  if (!isValidDate(value)) {
    throw domainError(400, 'validation_error', `${field} must be a valid YYYY-MM-DD date`)
  }
}

export const isValidPeriod = (from: string, to: string): boolean => isValidDate(from) && isValidDate(to) && from <= to

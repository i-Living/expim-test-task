export const sumRub = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0)

export const marginOf = (profitRub: number, revenueRub: number): number | null =>
  revenueRub === 0 ? null : profitRub / revenueRub

export const toBasisPoints = (margin: number | null): number | null =>
  margin === null ? null : Math.round(margin * 10000)

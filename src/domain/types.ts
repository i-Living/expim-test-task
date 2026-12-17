export const MARKETPLACE_CODES = ['ozon', 'wb'] as const

export type MarketplaceCode = (typeof MARKETPLACE_CODES)[number]

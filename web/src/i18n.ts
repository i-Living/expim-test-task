export type Lang = 'ru' | 'en'

const ru = {
  tagline: 'Управленческая аналитика · декабрь 2026',
  periodLabel: 'Период',
  from: 'с',
  to: 'по',
  marketplace: 'Площадка',
  allMarketplaces: 'Все площадки',
  ozon: 'Ozon',
  wb: 'Wildberries',

  sectionKpi: 'Ключевые показатели',
  sectionKpiHint: 'Нажмите на цифру, чтобы увидеть, из каких продаж она сложилась',
  sectionProducts: 'Прибыль по товарам',
  sectionProductsHint: 'По умолчанию — по убыванию прибыли; сортировка — кликом по заголовку столбца',
  sectionMarketplaces: 'По площадкам',
  sectionMarketplacesHint: 'Те же деньги в разрезе каналов и структура расходов',
  sectionStock: 'Остатки',
  sectionStockHint: 'Партии FIFO: остаток и стоимость',
  sectionOperations: 'Лента операций',
  sectionOperationsHint: 'Поступления, продажи и возвраты; нажмите на продажу для детализации',
  sectionForms: 'Добавить операцию',
  sectionFormsHint: 'Поступление, продажа и возврат пересчитывают все показатели',

  revenue: 'Выручка',
  cogs: 'Себестоимость',
  expenses: 'Расходы',
  profit: 'Прибыль',
  margin: 'Маржинальность',
  stock: 'В остатках',
  revenueDef: 'Сумма продаж по строкам: количество × цена',
  cogsDef: 'Себестоимость продаж по FIFO-списаниям партий',
  expensesDef: 'Комиссия + логистика + реклама по строкам продаж',
  profitDef: 'Выручка − себестоимость − расходы',
  marginDef: 'Прибыль / выручка; при нулевой выручке — прочерк',
  stockDef: 'Стоимость остатков: остаток партии × цена закупки',

  colProduct: 'Товар',
  colRevenue: 'Выручка',
  colCogs: 'Себестоимость',
  colExpenses: 'Расходы',
  colProfit: 'Прибыль',
  colMargin: 'Маржа',
  colStockQty: 'Остаток, шт',
  colStockValue: 'Остаток, ₽',
  colMarketplace: 'Площадка',
  colCommission: 'Комиссия',
  colLogistics: 'Логистика',
  colAdvertising: 'Реклама',
  colOther: 'Прочее',
  colUnlinked: 'Непривязанные',
  colDate: 'Дата',
  colQty: 'Кол-во',
  colUnitCost: 'Цена закупки',
  colUnitPrice: 'Цена',
  colValue: 'Стоимость',
  colType: 'Тип',
  colDocument: 'Документ',
  colAmount: 'Сумма',
  colAllocations: 'Списания',
  colFeeRefund: 'Возвращённая комиссия',

  typeReceipt: 'Поступление',
  typeSale: 'Продажа',
  typeReturn: 'Возврат',
  shortfallBadge: 'Нехватка: {n} шт',
  toLot: 'В партию',
  scrapped: 'В брак',
  noOperations: 'Операций нет',
  shortfallWarning: 'Остатка не хватает на {n} шт — себестоимость посчитана по доступным партиям',

  retry: 'Повторить',
  pageRange: '{from}–{to} из {total}',
  pageLabel: 'Страница {page}',
  pagePrev: 'Предыдущая страница',
  pageNext: 'Следующая страница',
  filterPlaceholder: 'Поиск…',
  noOptions: 'Ничего не найдено',
  pageInputLabel: 'Номер страницы',
  pageGo: 'Перейти',
  serverUnavailable: 'Сервер недоступен',
  noData: 'Нет данных за период',
  noStock: 'Нет остатков',

  sheetSubtitle: 'Строки продаж, сформировавшие показатель за выбранный период',
  sheetRevenue: 'Выручка: продажи периода',
  sheetCogs: 'Себестоимость: списания по партиям',
  sheetExpenses: 'Расходы: комиссия, логистика, реклама',
  sheetProfit: 'Прибыль: выручка − себестоимость − расходы',
  sheetMargin: 'Маржинальность: прибыль / выручка',

  detailTitle: 'Детализация продажи',
  detailAllocations: 'Списания по партиям (FIFO)',
  detailExpenses: 'Расходы',
  detailReturns: 'Возвраты',
  detailTotals: 'Итого',
  noAllocations: 'Списаний нет',
  noExpenses: 'Расходов нет',
  noReturns: 'Возвратов нет',
  lotBadge: 'В партию: {date} × {qty}',
  kinds: 'Виды расходов',
  labelRefund: 'Сумма возврата',
  labelFeeRefund: 'Возвращённая комиссия',

  newReceipt: 'Новое поступление',
  newSale: 'Новая продажа',
  newReturn: 'Новый возврат',
  fieldDate: 'Дата',
  fieldProduct: 'Товар',
  fieldQty: 'Количество',
  fieldUnitCost: 'Цена закупки, ₽',
  fieldUnitPrice: 'Цена продажи, ₽',
  fieldMarketplace: 'Площадка',
  fieldSaleLine: 'Строка продажи',
  fieldRefund: 'Сумма возврата, ₽',
  fieldFeeRefund: 'Возвращённая комиссия, ₽',
  fieldRestock: 'Вернуть в остаток',
  addReceipt: 'Добавить поступление',
  addSale: 'Добавить продажу',
  addReturn: 'Оформить возврат',
  colActions: 'Действия',
  deleteOperation: 'Удалить операцию',
  deleteAria: 'Удалить: {product}, {date}',
  deleteTitle: 'Удалить операцию?',
  deleteReceiptWarning:
    'Поступление от {date} ({product}, документ «{doc}») будет удалено вместе с партиями. Все показатели и остатки будут пересчитаны. Действие нельзя отменить.',
  deleteSaleWarning:
    'Продажа от {date} ({product}, документ «{doc}») будет удалена вместе со связанными возвратами и расходами. Все показатели будут пересчитаны. Действие нельзя отменить.',
  deleteReturnWarning:
    'Возврат от {date} ({product}, документ «{doc}») будет удалён. Себестоимость, расходы и остатки будут пересчитаны. Действие нельзя отменить.',
  deleteConfirm: 'Удалить',
  deleting: 'Удаление…',
  cancel: 'Отмена',
  submitting: 'Отправка…',
  available: 'доступно {n}',
  returnQtyLimit: 'Количество: от 1 до {n}',
  formInvalid: 'Проверьте поля: целые числа, количество больше нуля',
  stockWarning: 'Остатка не хватает: на складе {available} шт, списывается {qty} шт',
  noSaleLines: 'Нет строк продаж с непогашенным количеством',
  noProducts: 'Нет товаров',
  pieces: '{n} шт',
  footerScope: 'Текущий срез',
  footerNav: 'Разделы',
  footerStats: 'Продаж: {sales} · товаров: {products} · возвратов: {returns} · партий: {lots} · остаток: {qty} шт',
  footerFilterTip:
    'Фильтр площадки сужает продажи и зависящие от них показатели; остатки и поступления к площадке не привязаны.',
  footerCalcTip:
    'Себестоимость — по FIFO-партиям; суммы — в целых рублях; каждая операция пересчитывает все показатели.',
} as const

export type Dictionary = { [K in keyof typeof ru]: string }

const en: Dictionary = {
  tagline: 'Management analytics · December 2026',
  periodLabel: 'Period',
  from: 'from',
  to: 'to',
  marketplace: 'Marketplace',
  allMarketplaces: 'All marketplaces',
  ozon: 'Ozon',
  wb: 'Wildberries',

  sectionKpi: 'Key figures',
  sectionKpiHint: 'Click a figure to see the sale lines behind it',
  sectionProducts: 'Profit by product',
  sectionProductsHint: 'Profit descending by default; click a column header to sort',
  sectionMarketplaces: 'By marketplace',
  sectionMarketplacesHint: 'The same money per channel and the expense structure',
  sectionStock: 'Stock',
  sectionStockHint: 'FIFO lots: remaining quantity and value',
  sectionOperations: 'Operations',
  sectionOperationsHint: 'Receipts, sales and returns; click a sale for details',
  sectionForms: 'Add an operation',
  sectionFormsHint: 'A receipt, sale or return recalculates every figure',

  revenue: 'Revenue',
  cogs: 'COGS',
  expenses: 'Expenses',
  profit: 'Profit',
  margin: 'Margin',
  stock: 'In stock',
  revenueDef: 'Sum of sale lines: quantity × price',
  cogsDef: 'Cost of goods sold from FIFO lot allocations',
  expensesDef: 'Commission + logistics + advertising per sale line',
  profitDef: 'Revenue − COGS − expenses',
  marginDef: 'Profit / revenue; dash when revenue is zero',
  stockDef: 'Stock value: remaining lot quantity × unit cost',

  colProduct: 'Product',
  colRevenue: 'Revenue',
  colCogs: 'COGS',
  colExpenses: 'Expenses',
  colProfit: 'Profit',
  colMargin: 'Margin',
  colStockQty: 'Stock, pcs',
  colStockValue: 'Stock, ₽',
  colMarketplace: 'Marketplace',
  colCommission: 'Commission',
  colLogistics: 'Logistics',
  colAdvertising: 'Advertising',
  colOther: 'Other',
  colUnlinked: 'Unlinked',
  colDate: 'Date',
  colQty: 'Qty',
  colUnitCost: 'Unit cost',
  colUnitPrice: 'Price',
  colValue: 'Value',
  colType: 'Type',
  colDocument: 'Document',
  colAmount: 'Amount',
  colAllocations: 'Allocations',
  colFeeRefund: 'Commission refunded',

  typeReceipt: 'Receipt',
  typeSale: 'Sale',
  typeReturn: 'Return',
  shortfallBadge: 'Shortfall: {n} pcs',
  toLot: 'Restocked',
  scrapped: 'Scrapped',
  noOperations: 'No operations',
  shortfallWarning: 'Shortfall of {n} pcs — COGS is calculated from available lots',

  retry: 'Retry',
  pageRange: '{from}–{to} of {total}',
  pageLabel: 'Page {page}',
  pagePrev: 'Previous page',
  pageNext: 'Next page',
  filterPlaceholder: 'Search…',
  noOptions: 'No matches',
  pageInputLabel: 'Page number',
  pageGo: 'Go',
  serverUnavailable: 'Server unavailable',
  noData: 'No data for the period',
  noStock: 'No stock',

  sheetSubtitle: 'Sale lines behind this figure for the selected period',
  sheetRevenue: 'Revenue: sales of the period',
  sheetCogs: 'COGS: lot allocations',
  sheetExpenses: 'Expenses: commission, logistics, advertising',
  sheetProfit: 'Profit: revenue − COGS − expenses',
  sheetMargin: 'Margin: profit / revenue',

  detailTitle: 'Sale detail',
  detailAllocations: 'FIFO lot allocations',
  detailExpenses: 'Expenses',
  detailReturns: 'Returns',
  detailTotals: 'Total',
  noAllocations: 'No allocations',
  noExpenses: 'No expenses',
  noReturns: 'No returns',
  lotBadge: 'Restocked: {date} × {qty}',
  kinds: 'Expense kinds',
  labelRefund: 'Refund',
  labelFeeRefund: 'Commission refunded',

  newReceipt: 'New receipt',
  newSale: 'New sale',
  newReturn: 'New return',
  fieldDate: 'Date',
  fieldProduct: 'Product',
  fieldQty: 'Quantity',
  fieldUnitCost: 'Unit cost, ₽',
  fieldUnitPrice: 'Unit price, ₽',
  fieldMarketplace: 'Marketplace',
  fieldSaleLine: 'Sale line',
  fieldRefund: 'Refund, ₽',
  fieldFeeRefund: 'Commission refunded, ₽',
  fieldRestock: 'Restock to lot',
  addReceipt: 'Add receipt',
  addSale: 'Add sale',
  addReturn: 'Create return',
  colActions: 'Actions',
  deleteOperation: 'Delete operation',
  deleteAria: 'Delete: {product}, {date}',
  deleteTitle: 'Delete operation?',
  deleteReceiptWarning:
    'The receipt dated {date} ({product}, document “{doc}”) will be deleted together with its lots. All figures and stock will be recalculated. This action cannot be undone.',
  deleteSaleWarning:
    'The sale dated {date} ({product}, document “{doc}”) will be deleted together with its returns and expenses. All figures will be recalculated. This action cannot be undone.',
  deleteReturnWarning:
    'The return dated {date} ({product}, document “{doc}”) will be deleted. COGS, expenses and stock will be recalculated. This action cannot be undone.',
  deleteConfirm: 'Delete',
  deleting: 'Deleting…',
  cancel: 'Cancel',
  submitting: 'Submitting…',
  available: '{n} available',
  returnQtyLimit: 'Quantity: 1 to {n}',
  formInvalid: 'Check the fields: whole numbers, quantity above zero',
  stockWarning: 'Not enough stock: {available} pcs on hand, writing off {qty} pcs',
  noSaleLines: 'No sale lines with returnable quantity',
  noProducts: 'No products',
  pieces: '{n} pcs',
  footerScope: 'Current scope',
  footerNav: 'Sections',
  footerStats: 'Sales: {sales} · products: {products} · returns: {returns} · lots: {lots} · stock: {qty} pcs',
  footerFilterTip:
    'The marketplace filter narrows sales and the figures derived from them; stock and receipts are not tied to a marketplace.',
  footerCalcTip: 'COGS follows FIFO lots; amounts are whole rubles; every operation recalculates all figures.',
}

export const dictionaries: Record<Lang, Dictionary> = { ru, en }

const localeOf = (lang: Lang): string => (lang === 'ru' ? 'ru-RU' : 'en-US')

export const formatRub = (value: number, lang: Lang): string =>
  `${new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: 0 }).format(value)} ₽`

export const formatNumber = (value: number, lang: Lang): string =>
  new Intl.NumberFormat(localeOf(lang), { maximumFractionDigits: 0 }).format(value)

export const formatMargin = (margin: number | null, lang: Lang): string => {
  if (margin === null) return '—'
  return new Intl.NumberFormat(localeOf(lang), {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(margin)
}

export const formatDate = (iso: string, lang: Lang): string => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso
  const [year, month, day] = iso.split('-')
  return lang === 'ru' ? `${day}.${month}.${year}` : `${month}/${day}/${year}`
}

export const interpolate = (template: string, vars: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''))

export const marketplaceName = (code: string, t: Dictionary): string =>
  code === 'ozon' ? t.ozon : code === 'wb' ? t.wb : code

export const initialLang = (): Lang => {
  try {
    return localStorage.getItem('expim-lang') === 'en' ? 'en' : 'ru'
  } catch {
    return 'ru'
  }
}

export const persistLang = (lang: Lang): void => {
  try {
    localStorage.setItem('expim-lang', lang)
  } catch {
    // storage unavailable — ignore
  }
}

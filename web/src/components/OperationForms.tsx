import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import {
  type Period,
  type ProductRow,
  type SaleRow,
  useCreateReceipt,
  useCreateReturn,
  useCreateSale,
  useProducts,
  useSales,
} from '@/api'
import { ErrorAlert, TableSkeleton } from '@/components/Feedback'
import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type Dictionary, formatDate, interpolate, type Lang, marketplaceName } from '@/i18n'
import type { MarketplaceCode } from '../../../src/domain/types'

const isIsoDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value)

const parsePositiveInt = (value: string): number | null => {
  if (!/^\d+$/.test(value.trim())) return null
  const parsed = Number.parseInt(value, 10)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

const parseNonNegativeInt = (value: string): number | null => {
  if (!/^\d+$/.test(value.trim())) return null
  const parsed = Number.parseInt(value, 10)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

function ReceiptForm({ period, products, t }: { period: Period; products: ProductRow[]; t: Dictionary }) {
  const mutation = useCreateReceipt()
  const [date, setDate] = useState(period.to)
  const [productId, setProductId] = useState('')
  const [qty, setQty] = useState('1')
  const [unitCost, setUnitCost] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setDate(period.to)
  }, [period.to])

  const effectiveProductId = productId || String(products[0]?.product_id ?? '')
  const productItems = products.map((product) => ({ value: String(product.product_id), label: product.name }))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError(null)
    const parsedQty = parsePositiveInt(qty)
    const parsedCost = parseNonNegativeInt(unitCost)
    const parsedProductId = Number.parseInt(effectiveProductId, 10)
    if (!isIsoDate(date) || !Number.isSafeInteger(parsedProductId) || parsedQty === null || parsedCost === null) {
      setLocalError(t.formInvalid)
      return
    }
    mutation.mutate(
      { received_at: date, product_id: parsedProductId, qty: parsedQty, unit_cost_rub: parsedCost },
      {
        onSuccess: () => {
          setQty('1')
          setUnitCost('')
          setProductId('')
          setDate(period.to)
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid content-start gap-3 rounded-lg border border-line bg-card p-4">
      <h3 className="font-display text-lg">{t.newReceipt}</h3>
      {mutation.isError ? <ErrorAlert message={mutation.error.message} t={t} /> : null}
      {localError ? <ErrorAlert message={localError} t={t} /> : null}
      <Field id="receipt-date" label={t.fieldDate}>
        <Input id="receipt-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <Field id="receipt-product" label={t.fieldProduct}>
        {products.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t.noProducts}</p>
        ) : (
          <Select
            items={productItems}
            value={effectiveProductId}
            onValueChange={(value) => setProductId(typeof value === 'string' ? value : effectiveProductId)}
          >
            <SelectTrigger id="receipt-product" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {productItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="receipt-qty" label={t.fieldQty}>
          <Input
            id="receipt-qty"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
          />
        </Field>
        <Field id="receipt-cost" label={t.fieldUnitCost}>
          <Input
            id="receipt-cost"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={unitCost}
            onChange={(event) => setUnitCost(event.target.value)}
          />
        </Field>
      </div>
      <Button type="submit" disabled={mutation.isPending || products.length === 0}>
        {mutation.isPending ? t.submitting : t.addReceipt}
      </Button>
    </form>
  )
}

function SaleForm({ period, products, t }: { period: Period; products: ProductRow[]; t: Dictionary }) {
  const mutation = useCreateSale()
  const [date, setDate] = useState(period.to)
  const [marketplace, setMarketplace] = useState<MarketplaceCode>('ozon')
  const [productId, setProductId] = useState('')
  const [qty, setQty] = useState('1')
  const [unitPrice, setUnitPrice] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setDate(period.to)
  }, [period.to])

  const effectiveProductId = productId || String(products[0]?.product_id ?? '')
  const productItems = products.map((product) => ({ value: String(product.product_id), label: product.name }))
  const marketplaceItems = [
    { value: 'ozon', label: t.ozon },
    { value: 'wb', label: t.wb },
  ]
  const selectedProduct = products.find((product) => String(product.product_id) === effectiveProductId)
  const parsedQtyPreview = parsePositiveInt(qty)
  const stockWarning =
    selectedProduct && parsedQtyPreview !== null && parsedQtyPreview > selectedProduct.stock_qty
      ? { available: selectedProduct.stock_qty, qty: parsedQtyPreview }
      : null

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError(null)
    const parsedQty = parsePositiveInt(qty)
    const parsedPrice = parseNonNegativeInt(unitPrice)
    const parsedProductId = Number.parseInt(effectiveProductId, 10)
    if (!isIsoDate(date) || !Number.isSafeInteger(parsedProductId) || parsedQty === null || parsedPrice === null) {
      setLocalError(t.formInvalid)
      return
    }
    mutation.mutate(
      {
        sold_at: date,
        marketplace,
        product_id: parsedProductId,
        qty: parsedQty,
        unit_price_rub: parsedPrice,
      },
      {
        onSuccess: () => {
          setQty('1')
          setUnitPrice('')
          setProductId('')
          setDate(period.to)
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid content-start gap-3 rounded-lg border border-line bg-card p-4">
      <h3 className="font-display text-lg">{t.newSale}</h3>
      {mutation.isError ? <ErrorAlert message={mutation.error.message} t={t} /> : null}
      {localError ? <ErrorAlert message={localError} t={t} /> : null}
      <div className="grid grid-cols-2 gap-3">
        <Field id="sale-date" label={t.fieldDate}>
          <Input id="sale-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field id="sale-marketplace" label={t.fieldMarketplace}>
          <Select
            items={marketplaceItems}
            value={marketplace}
            onValueChange={(value) => setMarketplace(value === 'wb' ? 'wb' : 'ozon')}
          >
            <SelectTrigger id="sale-marketplace" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {marketplaceItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field id="sale-product" label={t.fieldProduct}>
        {products.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t.noProducts}</p>
        ) : (
          <Select
            items={productItems}
            value={effectiveProductId}
            onValueChange={(value) => setProductId(typeof value === 'string' ? value : effectiveProductId)}
          >
            <SelectTrigger id="sale-product" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {productItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="sale-qty" label={t.fieldQty}>
          <Input
            id="sale-qty"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
          />
        </Field>
        <Field id="sale-price" label={t.fieldUnitPrice}>
          <Input
            id="sale-price"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={unitPrice}
            onChange={(event) => setUnitPrice(event.target.value)}
          />
        </Field>
      </div>
      {stockWarning ? (
        <Alert className="border-primary/40 bg-secondary/60">
          <AlertTitle>{interpolate(t.stockWarning, stockWarning)}</AlertTitle>
        </Alert>
      ) : null}
      <Button type="submit" disabled={mutation.isPending || products.length === 0}>
        {mutation.isPending ? t.submitting : t.addSale}
      </Button>
    </form>
  )
}

function ReturnForm({ period, lines, lang, t }: { period: Period; lines: SaleRow[]; lang: Lang; t: Dictionary }) {
  const mutation = useCreateReturn()
  const [date, setDate] = useState(period.to)
  const [saleItemId, setSaleItemId] = useState('')
  const [qty, setQty] = useState('1')
  const [refund, setRefund] = useState<string | null>(null)
  const [feeRefund, setFeeRefund] = useState('0')
  const [restock, setRestock] = useState(true)
  const [localError, setLocalError] = useState<string | null>(null)

  useEffect(() => {
    setDate(period.to)
  }, [period.to])

  const effectiveLine = lines.find((line) => String(line.sale_item_id) === saleItemId) ?? lines[0]
  const lineItems = lines.map((line) => ({
    value: String(line.sale_item_id),
    label: `${formatDate(line.sold_at, lang)} · ${line.product} · ${marketplaceName(line.marketplace, t)} · ${interpolate(t.available, { n: line.available_qty })}`,
  }))
  const parsedQtyPreview = parsePositiveInt(qty)
  const effectiveRefund = refund ?? String((effectiveLine?.unit_price_rub ?? 0) * (parsedQtyPreview ?? 1))

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLocalError(null)
    if (!effectiveLine) {
      setLocalError(t.noSaleLines)
      return
    }
    const parsedQty = parsePositiveInt(qty)
    const parsedRefund = parseNonNegativeInt(effectiveRefund)
    const parsedFeeRefund = parseNonNegativeInt(feeRefund)
    if (parsedQty !== null && parsedQty > effectiveLine.available_qty) {
      setLocalError(interpolate(t.returnQtyLimit, { n: effectiveLine.available_qty }))
      return
    }
    if (!isIsoDate(date) || parsedQty === null || parsedRefund === null || parsedFeeRefund === null) {
      setLocalError(t.formInvalid)
      return
    }
    mutation.mutate(
      {
        returned_at: date,
        sale_item_id: effectiveLine.sale_item_id,
        qty: parsedQty,
        refund_rub: parsedRefund,
        fee_refund_rub: parsedFeeRefund,
        restock: restock ? 1 : 0,
      },
      {
        onSuccess: () => {
          setSaleItemId('')
          setQty('1')
          setRefund(null)
          setFeeRefund('0')
          setRestock(true)
          setDate(period.to)
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid content-start gap-3 rounded-lg border border-line bg-card p-4">
      <h3 className="font-display text-lg">{t.newReturn}</h3>
      {mutation.isError ? <ErrorAlert message={mutation.error.message} t={t} /> : null}
      {localError ? <ErrorAlert message={localError} t={t} /> : null}
      <Field id="return-date" label={t.fieldDate}>
        <Input id="return-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <Field id="return-line" label={t.fieldSaleLine}>
        {lines.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t.noSaleLines}</p>
        ) : (
          <Select
            items={lineItems}
            value={effectiveLine ? String(effectiveLine.sale_item_id) : ''}
            onValueChange={(value) => {
              if (typeof value === 'string') {
                setSaleItemId(value)
                setRefund(null)
              }
            }}
          >
            <SelectTrigger id="return-line" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="min-w-[22rem]">
              {lineItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="return-qty" label={t.fieldQty}>
          <Input
            id="return-qty"
            type="number"
            min={1}
            max={effectiveLine?.available_qty ?? 1}
            step={1}
            inputMode="numeric"
            value={qty}
            onChange={(event) => {
              setQty(event.target.value)
              setRefund(null)
            }}
          />
        </Field>
        <Field id="return-refund" label={t.fieldRefund}>
          <Input
            id="return-refund"
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            value={effectiveRefund}
            onChange={(event) => setRefund(event.target.value)}
          />
        </Field>
      </div>
      <Field id="return-fee" label={t.fieldFeeRefund}>
        <Input
          id="return-fee"
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          value={feeRefund}
          onChange={(event) => setFeeRefund(event.target.value)}
        />
      </Field>
      <div className="flex items-center gap-2">
        <Checkbox id="return-restock" checked={restock} onCheckedChange={(checked) => setRestock(Boolean(checked))} />
        <Label htmlFor="return-restock">{t.fieldRestock}</Label>
      </div>
      <Button type="submit" disabled={mutation.isPending || lines.length === 0}>
        {mutation.isPending ? t.submitting : t.addReturn}
      </Button>
    </form>
  )
}

export function OperationForms({ period, lang, t }: { period: Period; lang: Lang; t: Dictionary }) {
  const products = useProducts(period)
  const sales = useSales(period)

  if (products.isPending || sales.isPending) return <TableSkeleton rows={4} />
  if (products.isError || sales.isError) {
    return (
      <ErrorAlert
        message={products.error?.message ?? sales.error?.message}
        onRetry={() => {
          void products.refetch()
          void sales.refetch()
        }}
        t={t}
      />
    )
  }

  const returnable = sales.data.filter((row) => row.available_qty > 0)

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ReceiptForm period={period} products={products.data} t={t} />
      <SaleForm period={period} products={products.data} t={t} />
      <ReturnForm period={period} lines={returnable} lang={lang} t={t} />
    </div>
  )
}

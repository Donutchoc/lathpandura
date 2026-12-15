import { AlertTriangle, Gift, Minus, Plus, Save, ShoppingCart, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { errorCode, errorDetails, errorMessage } from '../../../shared/api/errors'
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue'
import { Badge } from '../../../shared/ui/Badge'
import { Button, ButtonLink } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader } from '../../../shared/ui/Card'
import { Field, Textarea } from '../../../shared/ui/Field'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, EmptyState, ErrorState, PageLoader, Spinner } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { cn } from '../../../shared/utils/cn'
import { formatMoney, formatNumber } from '../../../shared/utils/format'
import { useCustomer, useOrder, useOrderPreview, useSaveOrder } from '../api'
import { CustomerPicker } from '../components/CustomerPicker'
import { OrderTotals } from '../components/OrderTotals'
import { ProductSearch } from '../components/ProductSearch'
import { paths } from '../constants'

const MAX_QTY = 100000

const validQuantity = (text) => {
  const n = Number(text)
  return Number.isInteger(n) && n >= 1 && n <= MAX_QTY ? n : null
}

function QuantityInput({ value, onChange, label, invalid }) {
  const n = validQuantity(value) ?? 0
  return (
    <div className={cn('inline-flex h-9 items-center rounded-lg border bg-white shadow-sm', invalid ? 'border-red-400' : 'border-slate-300')}>
      <button type="button" onClick={() => onChange(String(Math.max(1, n - 1)))} disabled={n <= 1} aria-label={`Decrease ${label}`} className="flex h-full w-8 items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-40">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QTY}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`Quantity of ${label}`}
        aria-invalid={invalid || undefined}
        className="h-full w-16 border-x border-slate-200 text-center text-sm tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" onClick={() => onChange(String(Math.min(MAX_QTY, n + 1)))} disabled={n >= MAX_QTY} aria-label={`Increase ${label}`} className="flex h-full w-8 items-center justify-center text-slate-500 hover:text-slate-900 disabled:opacity-40">
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}

/**
 * The order form. Prices, discounts, free issues, VAT and stock are worked
 * out by the server on every change (the browser never calculates money).
 */
function OrderBuilder({ order, initialCustomer }) {
  const navigate = useNavigate()
  const toast = useToast()
  const isEdit = Boolean(order)
  const [customer, setCustomer] = useState(initialCustomer)
  const [cart, setCart] = useState(() =>
    (order?.items ?? [])
      .filter((i) => !i.isFreeIssue)
      .map((i) => ({ productId: i.productId, quantity: String(i.quantity), name: i.productName, code: i.productCode, unit: i.unit, unitPrice: i.unitPrice })),
  )
  const [notes, setNotes] = useState(order?.notes ?? '')
  const [dirty, setDirty] = useState(false)
  const save = useSaveOrder(order?.id)

  // Ask before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const items = useMemo(
    () => cart.map((line) => ({ productId: line.productId, quantity: validQuantity(line.quantity) })).filter((i) => i.quantity),
    [cart],
  )
  const hasInvalidQty = items.length !== cart.length
  const debouncedItems = useDebouncedValue(items, 400)
  const preview = useOrderPreview({ customerId: customer?.id, items: debouncedItems })
  const previewIsCurrent = debouncedItems === items && !preview.isFetching
  const quote = cart.length && customer ? preview.data : null

  const priced = useMemo(() => new Map((quote?.lines ?? []).filter((l) => !l.isFreeIssue).map((l) => [l.productId, l])), [quote])
  const freeLines = (quote?.lines ?? []).filter((l) => l.isFreeIssue)
  const shortages = new Map((quote?.stockWarnings ?? []).map((w) => [w.productId, w]))
  const selectedIds = useMemo(() => new Set(cart.map((l) => l.productId)), [cart])

  const change = (updater) => {
    setCart(updater)
    setDirty(true)
  }
  const addProduct = (p) => change((list) => [...list, { productId: p.id, quantity: '1', name: p.name, code: p.code, unit: p.unit, unitPrice: p.sellingPrice }])
  const setQuantity = (productId, quantity) => change((list) => list.map((l) => (l.productId === productId ? { ...l, quantity } : l)))
  const remove = (productId) => change((list) => list.filter((l) => l.productId !== productId))

  const canSave = customer && cart.length > 0 && !hasInvalidQty && !save.isPending
  const submit = () => {
    const body = { customerId: customer.id, items, notes: notes.trim() || null }
    save.mutate(isEdit ? { ...body, version: order.version } : body, {
      onSuccess: (saved) => {
        setDirty(false)
        toast.success(isEdit ? `Order ${saved.orderNo} was updated.` : `Order ${saved.orderNo} was saved as pending. Review it and confirm.`)
        navigate(paths.order(saved.id))
      },
    })
  }

  const previewError = preview.isError && customer && cart.length ? preview.error : null
  const notSellable = errorCode(previewError) === 'PRODUCTS_NOT_SELLABLE' ? new Map(errorDetails(previewError).map((d) => [d.productId, d.message])) : new Map()

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="1. Customer" description="Only active customers can order. The order goes to the customer's sales route." />
          <CardBody>
            <CustomerPicker
              customer={customer}
              onChange={(c) => {
                setCustomer(c)
                setDirty(true)
              }}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="2. Products" description="Search the catalogue and add products to the order." />
          <ProductSearch selectedIds={selectedIds} onAdd={addProduct} />
        </Card>

        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                3. Order lines
                {cart.length > 0 && <Badge tone="blue" dot={false}>{cart.length}</Badge>}
              </span>
            }
            description="Change quantities here. Free issues are added automatically."
            actions={preview.isFetching && <Spinner className="h-4 w-4" />}
          />
          {cart.length === 0 ? (
            <EmptyState icon={ShoppingCart} title="No products yet" description="Add products from the search above." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {cart.map((line) => {
                const price = priced.get(line.productId)
                const short = shortages.get(line.productId)
                const problem = notSellable.get(line.productId)
                const invalid = !validQuantity(line.quantity)
                return (
                  <li key={line.productId} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <div className="min-w-[180px] flex-1">
                      <p className="text-sm font-medium text-slate-900">{line.name}</p>
                      <p className="text-xs text-slate-500">
                        {line.code} · {line.unit} · LKR {formatMoney(price?.unitPrice ?? line.unitPrice)} each
                        {price && ` · ${formatNumber(price.availableQty)} available`}
                      </p>
                      {price && Number(price.discountAmount) > 0 && (
                        <p className="text-xs text-emerald-700">Discount LKR {formatMoney(price.discountAmount)}</p>
                      )}
                      {invalid && <p role="alert" className="text-xs text-red-600">Enter a whole number from 1 to {formatNumber(MAX_QTY)}.</p>}
                      {short && (
                        <p role="alert" className="flex items-center gap-1 text-xs text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Needs {formatNumber(short.requestedQty)}, only {formatNumber(short.availableQty)} available
                        </p>
                      )}
                      {problem && <p role="alert" className="text-xs text-red-600">{problem}</p>}
                    </div>
                    <QuantityInput value={line.quantity} onChange={(q) => setQuantity(line.productId, q)} label={line.name} invalid={invalid} />
                    <p className="w-28 text-right text-sm font-medium tabular-nums text-slate-900">{price ? formatMoney(price.lineNet) : '-'}</p>
                    <Button variant="ghost" size="icon" icon={Trash2} onClick={() => remove(line.productId)} aria-label={`Remove ${line.name}`} />
                  </li>
                )
              })}
              {freeLines.map((line) => (
                <li key={`free-${line.productId}`} className="flex items-center gap-4 bg-emerald-50/50 px-5 py-3">
                  <Gift className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <p className="flex-1 text-sm text-slate-800">
                    <span className="font-medium">{line.productName}</span> <span className="text-slate-500">({line.productCode})</span>
                  </p>
                  <Badge tone="green" dot={false}>Free × {formatNumber(line.quantity)}</Badge>
                  <p className="w-28 text-right text-sm tabular-nums text-slate-500">0.00</p>
                  <span className="w-9" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-6 xl:sticky xl:top-22 xl:self-start">
        <Card>
          <CardHeader title="Summary" description="Calculated by the server with today's prices and discounts." />
          <CardBody className="space-y-4">
            {!customer || cart.length === 0 ? (
              <p className="text-sm text-slate-500">Choose a customer and add products to see the totals.</p>
            ) : (
              <OrderTotals totals={quote?.totals} dimmed={!previewIsCurrent} />
            )}
            {quote?.stockWarnings?.length > 0 && (
              <Alert tone="warning" icon={AlertTriangle} title="Not enough stock">
                You can save this order, but it cannot be confirmed until stock is available or quantities are reduced.
              </Alert>
            )}
            {previewError && <Alert tone="danger">{errorMessage(previewError)}</Alert>}
            <Field label="Notes" hint="Optional. Shown to Warehouse and on the order.">
              <Textarea
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value)
                  setDirty(true)
                }}
              />
            </Field>
            {save.isError && <Alert tone="danger">{errorMessage(save.error)}</Alert>}
            <div className="flex flex-col gap-2">
              <Button icon={Save} onClick={submit} disabled={!canSave} loading={save.isPending}>
                {isEdit ? 'Save changes' : 'Save as pending order'}
              </Button>
              <ButtonLink variant="secondary" to={isEdit ? paths.order(order.id) : paths.orders}>
                Cancel
              </ButtonLink>
            </div>
            <p className="text-xs text-slate-500">Saving does not reserve stock. You confirm the order on the next screen.</p>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

export default function OrderBuilderPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const order = useOrder(id)
  const customerId = id ? order.data?.customerId : searchParams.get('customerId')
  const customer = useCustomer(customerId)

  const title = id ? `Edit order ${order.data?.orderNo ?? ''}` : 'New order'
  const back = id ? { to: paths.order(id), label: 'Back to order' } : { to: paths.orders, label: 'Orders' }

  if ((id && order.isLoading) || (customerId && customer.isLoading)) return <PageLoader />
  if (id && order.isError) return <ErrorState error={order.error} onRetry={order.refetch} />

  if (id && order.data.status !== 'draft') {
    return (
      <>
        <PageHeader title={title} back={back} />
        <Alert tone="warning" title="This order cannot be changed">
          Only pending orders can be edited. Order {order.data.orderNo} is already {order.data.status}.
        </Alert>
      </>
    )
  }

  // A deactivated customer from the address bar is not pre-selected.
  const initialCustomer = customer.data?.isActive || id ? (customer.data ?? null) : null

  return (
    <>
      <PageHeader title={title} description="Prices, discounts and VAT are calculated by the server." back={back} />
      <OrderBuilder key={id ?? `new-${customerId ?? ''}`} order={id ? order.data : null} initialCustomer={initialCustomer} />
    </>
  )
}

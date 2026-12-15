import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FlaskConical, X } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api/client'
import { errorMessage } from '../api/errors'
import { Button } from '../ui/Button'
import { Field, Select } from '../ui/Field'
import { Alert, Spinner } from '../ui/States'
import { useToast } from '../ui/useToast'

/**
 * DEVELOPMENT ONLY. A small panel that plays the Warehouse, mobile and Finance
 * modules, so the read-only Orders screens can be tested before those modules
 * exist. It appears only when the server answers devSimulator: true on
 * /health, which never happens in production.
 */

const WAREHOUSE_STEPS = ['picking', 'packing', 'packed', 'dispatched']
const DELIVERY_STEPS = ['dispatched', 'in_transit', 'delivered', 'partially_delivered', 'failed']
const FINANCE_STEPS = ['verified', 'rejected', 'unpaid', 'partially_paid', 'paid']

const useDevState = (enabled) =>
  useQuery({ queryKey: ['dev', 'state'], queryFn: () => api.get('/dev/simulate/state').then((r) => r.data), enabled, staleTime: 0 })

function Panel({ onClose }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const state = useDevState(true)
  const [form, setForm] = useState({ orderNo: '', warehouseStatus: 'packed', short: false, deliveryNo: '', deliveryStatus: 'delivered', invoiceNo: '', financeStatus: 'verified', increase: false })

  const set = (changes) => setForm((f) => ({ ...f, ...changes }))

  const run = useMutation({
    mutationFn: ({ action, body }) => api.post(`/dev/simulate/${action}`, body).then((r) => r.data.message),
    onSuccess: async (message) => {
      toast.success(message)
      await queryClient.invalidateQueries()
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const options = (items, labelOf) =>
    items?.map((item) => {
      const value = item.orderNo ?? item.deliveryNo ?? item.invoiceNo
      return (
        <option key={value} value={value}>
          {labelOf(item)}
        </option>
      )
    })

  const section = (title, children) => (
    <div className="space-y-2 border-t border-slate-200 pt-3 first:border-0 first:pt-0">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      {children}
    </div>
  )

  return (
    <div className="w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-amber-300 bg-white shadow-2xl">
      <div className="flex items-center justify-between gap-2 bg-amber-50 px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          Test simulator
        </p>
        <button type="button" onClick={onClose} aria-label="Close the simulator" className="rounded p-1 text-amber-800 hover:bg-amber-100">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="max-h-[70dvh] space-y-4 overflow-y-auto px-4 py-4">
        <Alert tone="warning">
          Plays Warehouse, the sales rep's mobile app and Finance, which your module cannot change itself. Development only.
        </Alert>

        {state.isLoading && (
          <div className="flex justify-center py-4">
            <Spinner />
          </div>
        )}

        {state.data && (
          <>
            {section(
              '1. Warehouse',
              <>
                <Field label="Confirmed order">
                  <Select value={form.orderNo} onChange={(e) => set({ orderNo: e.target.value })}>
                    <option value="">Choose an order...</option>
                    {options(state.data.orders, (o) => `${o.orderNo} (${o.warehouseStatus})`)}
                  </Select>
                </Field>
                <Field label="New warehouse status">
                  <Select value={form.warehouseStatus} onChange={(e) => set({ warehouseStatus: e.target.value })}>
                    {WAREHOUSE_STEPS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </Field>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={form.short} onChange={(e) => set({ short: e.target.checked })} className="h-4 w-4 rounded border-slate-300 accent-brand-700" />
                  Issue one unit less (test a short delivery)
                </label>
                <Button
                  size="sm"
                  disabled={!form.orderNo}
                  loading={run.isPending && run.variables?.action === 'warehouse'}
                  onClick={() => run.mutate({ action: 'warehouse', body: { orderNo: form.orderNo, status: form.warehouseStatus, short: form.short } })}
                >
                  Update warehouse status
                </Button>
              </>,
            )}

            {section(
              '2. Delivery (mobile app)',
              <>
                <Field label="Delivery">
                  <Select value={form.deliveryNo} onChange={(e) => set({ deliveryNo: e.target.value })}>
                    <option value="">Choose a delivery...</option>
                    {options(state.data.deliveries, (d) => `${d.deliveryNo} (${d.status})`)}
                  </Select>
                </Field>
                <Field label="New delivery status">
                  <Select value={form.deliveryStatus} onChange={(e) => set({ deliveryStatus: e.target.value })}>
                    {DELIVERY_STEPS.map((s) => (
                      <option key={s} value={s}>
                        {s.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button
                  size="sm"
                  disabled={!form.deliveryNo}
                  loading={run.isPending && run.variables?.action === 'delivery'}
                  onClick={() => run.mutate({ action: 'delivery', body: { deliveryNo: form.deliveryNo, status: form.deliveryStatus } })}
                >
                  Update delivery status
                </Button>
              </>,
            )}

            {section(
              '3. Invoice (sales rep & Finance)',
              <>
                <Field label="Invoice">
                  <Select value={form.invoiceNo} onChange={(e) => set({ invoiceNo: e.target.value })}>
                    <option value="">Choose an invoice...</option>
                    {options(state.data.invoices, (i) => `${i.invoiceNo} (${i.verificationStatus}, ${i.paymentStatus})`)}
                  </Select>
                </Field>
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={form.increase} onChange={(e) => set({ increase: e.target.checked })} className="h-4 w-4 rounded border-slate-300 accent-brand-700" />
                  Ask for MORE units (instead of fewer)
                </label>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!form.invoiceNo}
                  loading={run.isPending && run.variables?.action === 'adjustment'}
                  onClick={() => run.mutate({ action: 'adjustment', body: { invoiceNo: form.invoiceNo, increase: form.increase } })}
                >
                  Sales rep asks for an adjustment
                </Button>
                <Field label="Finance status">
                  <Select value={form.financeStatus} onChange={(e) => set({ financeStatus: e.target.value })}>
                    {FINANCE_STEPS.map((s) => (
                      <option key={s} value={s}>
                        {s.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!form.invoiceNo}
                  loading={run.isPending && run.variables?.action === 'finance'}
                  onClick={() => run.mutate({ action: 'finance', body: { invoiceNo: form.invoiceNo, status: form.financeStatus } })}
                >
                  Set Finance status
                </Button>
              </>,
            )}
          </>
        )}
      </div>
    </div>
  )
}

export function DevSimulator() {
  const [open, setOpen] = useState(false)
  const health = useQuery({
    queryKey: ['dev', 'health'],
    queryFn: () => api.get('/health').then((r) => r.data),
    staleTime: Infinity,
    retry: false,
  })

  if (!health.data?.devSimulator) return null

  return (
    <div className="no-print fixed bottom-4 left-4 z-40 flex flex-col items-start gap-2">
      {open && <Panel onClose={() => setOpen(false)} />}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 shadow-lg hover:bg-amber-100"
        >
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          Test simulator
        </button>
      )}
    </div>
  )
}

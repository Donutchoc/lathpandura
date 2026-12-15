import { CalendarPlus, Info, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { applyFieldErrors, errorMessage } from '../../../shared/api/errors'
import { Button, ButtonLink } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader } from '../../../shared/ui/Card'
import { Field, Input, Select, Textarea } from '../../../shared/ui/Field'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, EmptyState, ErrorState, Skeleton } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { formatDate, formatMoney, todayIso } from '../../../shared/utils/format'
import { useDeliveryResources, useRoutes, useScheduleDelivery, useSchedulableOrders } from '../api'
import { StatusBadge } from '../components/StatusBadge'
import { paths } from '../constants'

/** Vehicle or driver dropdown. Busy ones are shown but cannot be chosen. */
function ResourceSelect({ label, items, value, onChange, labelOf, error, loading, hint, required }) {
  return (
    <Field label={label} required={required} error={error} hint={hint}>
      <Select value={value} onChange={(e) => onChange(e.target.value)} disabled={loading || !items} invalid={Boolean(error)}>
        <option value="">{loading ? 'Loading...' : 'Choose...'}</option>
        {items?.map((item) => (
          <option key={item.id} value={item.id} disabled={!item.isAvailable}>
            {labelOf(item)}
            {item.isAvailable ? '' : ' - already booked'}
          </option>
        ))}
      </Select>
    </Field>
  )
}

export default function DeliverySchedulePage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const today = todayIso()

  const [routeId, setRouteId] = useState(searchParams.get('routeId') ?? '')
  const [scheduledDate, setScheduledDate] = useState(today)
  const [vehicleId, setVehicleId] = useState('')
  const [driverId, setDriverId] = useState('')
  const [orderIds, setOrderIds] = useState([])
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})

  const routes = useRoutes()
  const orders = useSchedulableOrders(routeId)
  const resources = useDeliveryResources(scheduledDate)
  const schedule = useScheduleDelivery()

  const route = routes.data?.find((r) => String(r.id) === String(routeId))
  const selected = useMemo(() => new Set(orderIds), [orderIds])
  const selectedOrders = orders.data?.filter((o) => selected.has(o.id)) ?? []
  const selectedValue = selectedOrders.reduce((sum, o) => sum + Number(o.netTotal), 0)

  const setRoute = (value) => {
    setRouteId(value)
    setOrderIds([])
  }
  const toggleOrder = (id) => setOrderIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  const toggleAll = () => setOrderIds(orderIds.length === orders.data?.length ? [] : (orders.data ?? []).map((o) => o.id))

  const validate = () => {
    const next = {}
    if (!routeId) next.routeId = 'Choose a sales route'
    if (!scheduledDate) next.scheduledDate = 'Choose a delivery date'
    else if (scheduledDate < today) next.scheduledDate = 'The delivery date cannot be in the past'
    if (!vehicleId) next.vehicleId = 'Choose a vehicle'
    if (!driverId) next.driverId = 'Choose a driver'
    if (!orderIds.length) next.orderIds = 'Select at least one order'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = (event) => {
    event.preventDefault()
    if (!validate()) return
    schedule.mutate(
      { routeId: Number(routeId), scheduledDate, vehicleId: Number(vehicleId), driverId: Number(driverId), orderIds, notes: notes.trim() || null },
      {
        onSuccess: (delivery) => {
          toast.success(`Delivery ${delivery.deliveryNo} was scheduled for ${formatDate(delivery.scheduledDate)}.`)
          navigate(paths.delivery(delivery.id))
        },
        onError: (error) => {
          const applied = {}
          applyFieldErrors(error, (field, { message }) => {
            applied[field] = message
          })
          setErrors(applied)
        },
      },
    )
  }

  const ordersForRoute = orders.data ?? []

  return (
    <>
      <PageHeader
        title="Schedule delivery"
        description="One delivery run covers confirmed orders of a single sales route, with one vehicle and one driver."
        back={{ to: paths.deliveries, label: 'Deliveries' }}
      />

      <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="1. Route and date" />
            <CardBody className="grid gap-5 sm:grid-cols-2">
              <Field label="Sales route" required error={errors.routeId}>
                <Select value={routeId} onChange={(e) => setRoute(e.target.value)} disabled={routes.isLoading} invalid={Boolean(errors.routeId)}>
                  <option value="">{routes.isLoading ? 'Loading...' : 'Choose...'}</option>
                  {routes.data?.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.code}) - {r.areaName}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Delivery date" required error={errors.scheduledDate} hint="Today or later.">
                <Input type="date" value={scheduledDate} min={today} onChange={(e) => setScheduledDate(e.target.value)} invalid={Boolean(errors.scheduledDate)} />
              </Field>
              {route && (
                <p className="text-sm text-slate-600 sm:col-span-2">
                  Sales rep for this route: <span className="font-medium text-slate-900">{route.salesRepName ?? 'not assigned'}</span>
                  {!route.salesRepName && ' - nobody will be notified in the mobile app.'}
                </p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="2. Vehicle and driver" description="Only free vehicles and drivers can be chosen for the date." />
            <CardBody className="grid gap-5 sm:grid-cols-2">
              <ResourceSelect
                label="Vehicle"
                required
                items={resources.data?.vehicles}
                value={vehicleId}
                onChange={setVehicleId}
                labelOf={(v) => `${v.regNo} (${v.vehicleType})`}
                error={errors.vehicleId}
                loading={resources.isLoading}
              />
              <ResourceSelect
                label="Driver"
                required
                items={resources.data?.drivers}
                value={driverId}
                onChange={setDriverId}
                labelOf={(d) => `${d.fullName} - ${d.licenseNo}`}
                error={errors.driverId}
                loading={resources.isLoading}
              />
              {resources.isError && <Alert tone="danger" className="sm:col-span-2">{errorMessage(resources.error)}</Alert>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="3. Orders"
              description={routeId ? 'Confirmed orders of this route that are not on a delivery yet.' : 'Choose a route first.'}
              actions={
                ordersForRoute.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={toggleAll}>
                    {orderIds.length === ordersForRoute.length ? 'Clear all' : 'Select all'}
                  </Button>
                )
              }
            />
            {errors.orderIds && (
              <p role="alert" className="px-5 pt-3 text-sm text-red-600">
                {errors.orderIds}
              </p>
            )}
            {orders.isLoading && (
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            )}
            {orders.isError && <ErrorState error={orders.error} onRetry={orders.refetch} />}
            {orders.data && ordersForRoute.length === 0 && (
              <EmptyState
                icon={Truck}
                title={routeId ? 'No orders waiting for delivery on this route' : 'Choose a route'}
                description={routeId ? 'Every confirmed order of this route is already on a delivery, or there are none yet.' : 'The orders of the route will appear here.'}
              />
            )}
            {ordersForRoute.length > 0 && (
              <ul className="divide-y divide-slate-100">
                {ordersForRoute.map((o) => (
                  <li key={o.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-5 py-3.5 hover:bg-slate-50">
                      <input type="checkbox" checked={selected.has(o.id)} onChange={() => toggleOrder(o.id)} className="mt-1 h-4 w-4 rounded border-slate-300 accent-brand-700" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-900">{o.orderNo}</span>
                          <StatusBadge kind="warehouse" value={o.warehouseStatus} />
                          {o.invoiceNo && <span className="text-xs text-slate-500">{o.invoiceNo}</span>}
                        </span>
                        <span className="block truncate text-sm text-slate-700">{o.customerName}</span>
                        <span className="block truncate text-xs text-slate-500">{o.customerAddress}</span>
                      </span>
                      <span className="shrink-0 text-sm font-medium tabular-nums text-slate-900">LKR {formatMoney(o.netTotal)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6 xl:sticky xl:top-22 xl:self-start">
          <Card>
            <CardHeader title="Delivery summary" />
            <CardBody className="space-y-4">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Route</dt>
                  <dd className="text-right font-medium text-slate-900">{route?.name ?? '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Date</dt>
                  <dd className="font-medium text-slate-900">{scheduledDate ? formatDate(scheduledDate) : '-'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Orders</dt>
                  <dd className="font-medium tabular-nums text-slate-900">{orderIds.length}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-slate-200 pt-2">
                  <dt className="text-slate-600">Total value (LKR)</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">{formatMoney(selectedValue)}</dd>
                </div>
              </dl>
              <Field label="Notes" hint="Optional. For the driver or sales rep.">
                <Textarea rows={3} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              {schedule.isError && !Object.keys(errors).length && <Alert tone="danger">{errorMessage(schedule.error)}</Alert>}
              <div className="flex flex-col gap-2">
                <Button type="submit" icon={CalendarPlus} loading={schedule.isPending}>
                  Schedule delivery
                </Button>
                <ButtonLink variant="secondary" to={paths.deliveries}>
                  Cancel
                </ButtonLink>
              </div>
              <Alert tone="info" icon={Info}>
                The sales rep records what was delivered in the mobile app. You can follow it on the delivery page.
              </Alert>
            </CardBody>
          </Card>
        </div>
      </form>
    </>
  )
}

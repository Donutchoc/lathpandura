import { CalendarClock, Info, Package } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { errorMessage } from '../../../shared/api/errors'
import { Button } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader, Detail } from '../../../shared/ui/Card'
import { Field, Input, Select, Textarea } from '../../../shared/ui/Field'
import { Modal } from '../../../shared/ui/Modal'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, ErrorState, PageLoader } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { formatDate, formatDateTime, formatMoney, formatNumber, todayIso } from '../../../shared/utils/format'
import { useDelivery, useDeliveryResources, useRescheduleDelivery } from '../api'
import { StatusBadge } from '../components/StatusBadge'
import { paths } from '../constants'

function RescheduleForm({ delivery, onDone, onCancel }) {
  const today = todayIso()
  const [scheduledDate, setScheduledDate] = useState(delivery.scheduledDate)
  const [vehicleId, setVehicleId] = useState(String(delivery.vehicleId))
  const [driverId, setDriverId] = useState(String(delivery.driverId))
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const resources = useDeliveryResources(scheduledDate, delivery.id)
  const reschedule = useRescheduleDelivery(delivery.id)

  const reasonError = reason.trim().length < 3 ? 'Please give a reason (at least 3 characters).' : ''
  const dateError = scheduledDate < today ? 'The delivery date cannot be in the past.' : ''

  const submit = (event) => {
    event.preventDefault()
    setTouched(true)
    if (reasonError || dateError || !vehicleId || !driverId) return
    reschedule.mutate(
      { scheduledDate, vehicleId: Number(vehicleId), driverId: Number(driverId), reason: reason.trim() },
      { onSuccess: onDone },
    )
  }

  const options = (items, labelOf, currentId) =>
    items?.map((item) => (
      <option key={item.id} value={item.id} disabled={!item.isAvailable && String(item.id) !== String(currentId)}>
        {labelOf(item)}
        {item.isAvailable || String(item.id) === String(currentId) ? '' : ' - already booked'}
      </option>
    ))

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="New delivery date" required error={touched ? dateError : ''}>
        <Input type="date" value={scheduledDate} min={today} onChange={(e) => setScheduledDate(e.target.value)} invalid={Boolean(touched && dateError)} />
      </Field>
      <Field label="Vehicle" required>
        <Select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} disabled={resources.isLoading}>
          {options(resources.data?.vehicles, (v) => `${v.regNo} (${v.vehicleType})`, delivery.vehicleId)}
        </Select>
      </Field>
      <Field label="Driver" required>
        <Select value={driverId} onChange={(e) => setDriverId(e.target.value)} disabled={resources.isLoading}>
          {options(resources.data?.drivers, (d) => `${d.fullName} - ${d.licenseNo}`, delivery.driverId)}
        </Select>
      </Field>
      <Field label="Reason for rescheduling" required error={touched ? reasonError : ''} hint="The sales rep is told about the change.">
        <Textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: vehicle sent for service" invalid={Boolean(touched && reasonError)} />
      </Field>
      {reschedule.isError && <Alert tone="danger">{errorMessage(reschedule.error)}</Alert>}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel} disabled={reschedule.isPending}>
          Go back
        </Button>
        <Button type="submit" loading={reschedule.isPending}>
          Save new schedule
        </Button>
      </div>
    </form>
  )
}

export default function DeliveryDetailPage() {
  const { id } = useParams()
  const toast = useToast()
  const query = useDelivery(id)
  const [rescheduling, setRescheduling] = useState(false)

  if (query.isLoading) return <PageLoader />
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />
  const delivery = query.data

  return (
    <>
      <PageHeader
        title={`Delivery ${delivery.deliveryNo}`}
        tabTitle={delivery.deliveryNo}
        description={`${delivery.routeName} · ${formatDate(delivery.scheduledDate)}`}
        back={{ to: paths.deliveries, label: 'Deliveries' }}
        badges={<StatusBadge kind="delivery" value={delivery.status} />}
        actions={
          delivery.permissions.canReschedule && (
            <Button variant="secondary" icon={CalendarClock} onClick={() => setRescheduling(true)}>
              Reschedule
            </Button>
          )
        }
      />

      {!delivery.permissions.canReschedule && delivery.status === 'scheduled' && (
        <Alert tone="info" className="mb-6">This delivery can no longer be rescheduled.</Alert>
      )}
      {delivery.status !== 'scheduled' && (
        <Alert tone="info" icon={Info} className="mb-6">
          The delivery status and delivered quantities are recorded by the sales rep in the mobile app. This page only shows them.
        </Alert>
      )}

      <Card className="mb-6">
        <CardHeader title="Run details" />
        <CardBody>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Route">
              {delivery.routeName} · {delivery.areaName}
            </Detail>
            <Detail label="Scheduled date">{formatDate(delivery.scheduledDate)}</Detail>
            <Detail label="Vehicle">
              {delivery.vehicleRegNo} ({delivery.vehicleType})
            </Detail>
            <Detail label="Driver">
              {delivery.driverName}
              {delivery.driverPhone ? ` · ${delivery.driverPhone}` : ''}
            </Detail>
            <Detail label="Sales rep">{delivery.salesRepName ?? 'Not assigned'}</Detail>
            <Detail label="Orders on this run">{formatNumber(delivery.orderCount)}</Detail>
            <Detail label="Created">{formatDateTime(delivery.createdAt)}</Detail>
            {delivery.notes && <Detail label="Notes">{delivery.notes}</Detail>}
          </dl>
        </CardBody>
      </Card>

      <div className="space-y-6">
        {delivery.orders.map((order) => (
          <Card key={order.orderId}>
            <CardHeader
              title={
                <span className="flex flex-wrap items-center gap-2">
                  <Link to={paths.order(order.orderId)} className="text-brand-700 hover:underline">
                    {order.orderNo}
                  </Link>
                  <StatusBadge kind="deliveryOrder" value={order.deliveryStatus} />
                </span>
              }
              description={`${order.customerName} · ${order.customerAddress} · ${order.customerContactNo}`}
              actions={
                <div className="text-right text-sm">
                  <p className="font-semibold tabular-nums text-slate-900">LKR {formatMoney(order.netTotal)}</p>
                  {order.invoiceId && (
                    <Link to={paths.invoice(order.invoiceId)} className="text-xs text-brand-700 hover:underline">
                      {order.invoiceNo}
                    </Link>
                  )}
                </div>
              }
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-max text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th scope="col" className="px-5 py-3 text-left">Product</th>
                    <th scope="col" className="px-5 py-3 text-right">To deliver</th>
                    <th scope="col" className="px-5 py-3 text-right">Delivered</th>
                    <th scope="col" className="px-5 py-3 text-right">Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">
                          {item.productName}
                          {item.isFreeIssue && <span className="ml-2 text-xs font-normal text-emerald-700">Free issue</span>}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.productCode} · {item.unit}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatNumber(item.dueQty)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{formatNumber(item.deliveredQty)}</td>
                      <td className={`px-5 py-3 text-right tabular-nums ${item.remainingQty > 0 ? 'font-medium text-amber-700' : 'text-slate-500'}`}>
                        {formatNumber(item.remainingQty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
        {delivery.orders.length === 0 && (
          <Card>
            <CardBody>
              <p className="flex items-center gap-2 text-sm text-slate-500">
                <Package className="h-4 w-4" aria-hidden="true" />
                No orders are linked to this delivery.
              </p>
            </CardBody>
          </Card>
        )}
      </div>

      <Modal open={rescheduling} onClose={() => setRescheduling(false)} title={`Reschedule ${delivery.deliveryNo}`} description="Change the date, vehicle or driver.">
        <RescheduleForm
          delivery={delivery}
          onCancel={() => setRescheduling(false)}
          onDone={(updated) => {
            setRescheduling(false)
            toast.success(`Delivery ${updated.deliveryNo} was moved to ${formatDate(updated.scheduledDate)}.`)
          }}
        />
      </Modal>
    </>
  )
}

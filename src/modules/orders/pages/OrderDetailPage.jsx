import { AlertTriangle, CheckCircle2, FilePlus2, FileText, Pencil, Truck, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorCode, errorDetails } from '../../../shared/api/errors'
import { Button, ButtonLink } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader, Detail } from '../../../shared/ui/Card'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, ErrorState, PageLoader } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { formatDate, formatDateTime, formatLkr, formatNumber } from '../../../shared/utils/format'
import { useCancelOrder, useConfirmOrder, useGenerateInvoice, useOrder, useOrderHistory } from '../api'
import { LineItemsTable } from '../components/LineItemsTable'
import { OrderTotals } from '../components/OrderTotals'
import { StatusBadge } from '../components/StatusBadge'
import { StatusTimeline } from '../components/StatusTimeline'
import { WarehouseProgress } from '../components/WarehouseProgress'
import { paths } from '../constants'

function ShortageList({ items }) {
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5">
      {items.map((s) => (
        <li key={s.productId}>
          {s.productName ?? `Product ${s.productId}`}: needs {formatNumber(s.requestedQty)}, only {formatNumber(s.availableQty)} available
        </li>
      ))}
    </ul>
  )
}

export default function OrderDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const query = useOrder(id)
  const history = useOrderHistory(id)
  const confirm = useConfirmOrder(id)
  const cancel = useCancelOrder(id)
  const invoice = useGenerateInvoice()
  const [dialog, setDialog] = useState(null) // 'confirm' | 'cancel' | 'invoice'

  if (query.isLoading) return <PageLoader />
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />
  const order = query.data
  const { permissions } = order
  const isDraft = order.status === 'draft'
  const showFulfilment = order.status === 'confirmed' || order.status === 'completed'

  const closeDialog = () => {
    setDialog(null)
    confirm.reset()
    cancel.reset()
    invoice.reset()
  }

  const doConfirm = () =>
    confirm.mutate(order.version, {
      onSuccess: (o) => {
        closeDialog()
        toast.success(`Order ${o.orderNo} is confirmed. Stock is reserved and Warehouse was told.`)
      },
    })
  const doCancel = (reason) =>
    cancel.mutate(reason, {
      onSuccess: (o) => {
        closeDialog()
        toast.success(`Order ${o.orderNo} was cancelled.`)
      },
    })
  const doInvoice = () =>
    invoice.mutate(order.id, {
      onSuccess: (inv) => {
        closeDialog()
        toast.success(`Invoice ${inv.invoiceNo} was created.`)
        navigate(paths.invoice(inv.id))
      },
    })

  const confirmShortages = errorCode(confirm.error) === 'INSUFFICIENT_STOCK' ? errorDetails(confirm.error) : []

  const fulfilmentColumns = showFulfilment
    ? [
        { key: 'issued', header: 'Issued', cell: (l) => (l.issuedQty == null ? '-' : formatNumber(l.issuedQty)) },
        { key: 'delivered', header: 'Delivered', cell: (l) => formatNumber(l.deliveredQty ?? 0) },
      ]
    : []

  return (
    <>
      <PageHeader
        title={`Order ${order.orderNo}`}
        tabTitle={order.orderNo}
        description={`Created ${formatDateTime(order.createdAt)} by ${order.createdByName ?? 'System'}`}
        back={{ to: paths.orders, label: 'Orders' }}
        badges={
          <>
            <StatusBadge kind="order" value={order.status} />
            {showFulfilment && <StatusBadge kind="warehouse" value={order.warehouseStatus} />}
          </>
        }
        actions={
          <>
            {permissions.canEdit && (
              <ButtonLink variant="secondary" to={paths.orderEdit(order.id)} icon={Pencil}>
                Edit
              </ButtonLink>
            )}
            {permissions.canCancel && (
              <Button variant="dangerOutline" icon={XCircle} onClick={() => setDialog('cancel')}>
                {isDraft ? 'Discard' : 'Cancel order'}
              </Button>
            )}
            {isDraft && (
              <Button icon={CheckCircle2} onClick={() => setDialog('confirm')} disabled={!permissions.canConfirm}>
                Confirm order
              </Button>
            )}
            {permissions.canInvoice && (
              <Button icon={FilePlus2} onClick={() => setDialog('invoice')}>
                Generate invoice
              </Button>
            )}
            {order.invoiceId && (
              <ButtonLink variant="secondary" to={paths.invoice(order.invoiceId)} icon={FileText}>
                Invoice {order.invoiceNo}
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="mb-6 space-y-3">
        {isDraft && order.stockWarnings.length > 0 && (
          <Alert tone="warning" icon={AlertTriangle} title="Not enough stock to confirm">
            <ShortageList items={order.stockWarnings} />
            <p className="mt-2">Reduce the quantities or wait until Warehouse receives stock.</p>
          </Alert>
        )}
        {isDraft && order.pricingIssues.length > 0 && (
          <Alert tone="danger" title="Some products cannot be sold any more">
            <ul className="mt-1 list-disc pl-5">
              {order.pricingIssues.map((p) => <li key={p.productId}>{p.message}</li>)}
            </ul>
            <p className="mt-2">Edit the order and remove them.</p>
          </Alert>
        )}
        {isDraft && !order.customerIsActive && (
          <Alert tone="danger" title="The customer is deactivated">This order cannot be confirmed. Activate the customer or discard the order.</Alert>
        )}
        {isDraft && permissions.canConfirm && (
          <Alert tone="info" title="Review before confirming">
            Prices below are today's prices. When you confirm, they are fixed for this order, stock is reserved, and the order is sent to Warehouse.
          </Alert>
        )}
        {order.status === 'cancelled' && (
          <Alert tone="danger" title={`Cancelled on ${formatDateTime(order.cancelledAt)} by ${order.cancelledByName ?? '-'}`}>
            Reason: {order.cancelReason}
          </Alert>
        )}
        {order.status === 'confirmed' && order.warehouseStatus !== 'pending' && !permissions.canInvoice && !order.invoiceId && (
          <Alert tone="info">Warehouse is working on this order. You can generate the invoice when it is packed.</Alert>
        )}
      </div>

      {showFulfilment && (
        <Card className="mb-6">
          <CardHeader title="Warehouse progress" description="Updated by the Warehouse Manager." />
          <CardBody>
            <WarehouseProgress status={order.warehouseStatus} updatedAt={order.warehouseUpdatedAt} />
          </CardBody>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Customer" />
            <CardBody>
              <dl className="grid gap-5 sm:grid-cols-2">
                <Detail label="Shop">
                  <Link to={paths.customer(order.customerId)} className="font-medium text-brand-700 hover:underline">
                    {order.customerName}
                  </Link>{' '}
                  <span className="text-slate-500">({order.customerCode})</span>
                </Detail>
                <Detail label="Contact">{order.customerContactNo}</Detail>
                <Detail label="Area / route">
                  {order.areaName} / {order.routeName}
                </Detail>
                <Detail label="Sales rep">{order.salesRep?.name ?? 'Not assigned'}</Detail>
                <Detail label="Address" className="sm:col-span-2">{order.customerAddress}</Detail>
                {order.notes && <Detail label="Notes" className="sm:col-span-2">{order.notes}</Detail>}
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Items" description={isDraft ? 'Recalculated with today\'s prices each time this page opens.' : 'Prices fixed when the order was confirmed.'} />
            <LineItemsTable lines={order.items} extra={fulfilmentColumns} quantityHeader="Ordered" />
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Totals" />
            <CardBody>
              <OrderTotals totals={order} />
            </CardBody>
          </Card>

          {order.delivery && (
            <Card>
              <CardHeader title="Delivery" />
              <CardBody className="space-y-3 text-sm">
                <Link to={paths.delivery(order.delivery.id)} className="flex items-center gap-2 font-medium text-brand-700 hover:underline">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  {order.delivery.deliveryNo}
                </Link>
                <p className="text-slate-600">Scheduled for {formatDate(order.delivery.scheduledDate)}</p>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge kind="delivery" value={order.delivery.status} />
                  <StatusBadge kind="deliveryOrder" value={order.delivery.deliveryStatus} />
                </div>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="History" />
            <CardBody>
              <StatusTimeline query={history} />
            </CardBody>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'confirm'}
        onClose={closeDialog}
        title={`Confirm order ${order.orderNo}?`}
        message={`${order.customerName} · ${formatLkr(order.netTotal)}. Prices are fixed, stock is reserved and Warehouse is told to prepare the order. A confirmed order cannot be edited.`}
        confirmLabel="Confirm order"
        loading={confirm.isPending}
        error={confirmShortages.length || errorCode(confirm.error) === 'STALE_VERSION' ? null : confirm.error}
        onConfirm={doConfirm}
      >
        {confirmShortages.length > 0 && (
          <Alert tone="danger" title="Not enough stock. Nothing was reserved.">
            <ShortageList items={confirmShortages} />
          </Alert>
        )}
        {errorCode(confirm.error) === 'STALE_VERSION' && (
          <Alert tone="warning" title="This order was changed by someone else">
            The page now shows the latest version. Check it and confirm again.
          </Alert>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === 'cancel'}
        onClose={closeDialog}
        title={isDraft ? `Discard order ${order.orderNo}?` : `Cancel order ${order.orderNo}?`}
        message={isDraft ? 'The order is kept in the list as cancelled, with your reason.' : 'Reserved stock is released, and the sales rep and Warehouse are told.'}
        confirmLabel={isDraft ? 'Discard order' : 'Cancel order'}
        tone="danger"
        requireReason
        reasonLabel="Reason for cancelling"
        reasonPlaceholder="For example: customer changed the order"
        loading={cancel.isPending}
        error={cancel.error}
        onConfirm={doCancel}
      />

      <ConfirmDialog
        open={dialog === 'invoice'}
        onClose={closeDialog}
        title={`Generate the invoice for ${order.orderNo}?`}
        message="The invoice uses the quantities Warehouse issued and the prices fixed at confirmation. Only one invoice can be made per order."
        confirmLabel="Generate invoice"
        loading={invoice.isPending}
        error={invoice.error}
        onConfirm={doInvoice}
      />
    </>
  )
}

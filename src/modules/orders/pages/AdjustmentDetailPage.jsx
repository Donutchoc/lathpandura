import { AlertTriangle, Check, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader, Detail } from '../../../shared/ui/Card'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, ErrorState, PageLoader } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { cn } from '../../../shared/utils/cn'
import { formatDateTime, formatMoney, formatNumber } from '../../../shared/utils/format'
import { useAdjustment, useDecideAdjustment } from '../api'
import { StatusBadge } from '../components/StatusBadge'
import { paths } from '../constants'

function Difference({ value }) {
  const n = Number(value)
  if (n === 0) return <span className="text-slate-400">no change</span>
  return (
    <span className={cn('font-medium tabular-nums', n < 0 ? 'text-emerald-700' : 'text-amber-700')}>
      {n > 0 ? '+' : '-'}
      {formatMoney(Math.abs(n))}
    </span>
  )
}

export default function AdjustmentDetailPage() {
  const { id } = useParams()
  const toast = useToast()
  const query = useAdjustment(id)
  const decide = useDecideAdjustment(id)
  const [dialog, setDialog] = useState(null) // 'approve' | 'reject'

  if (query.isLoading) return <PageLoader />
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />
  const adjustment = query.data
  const canDecide = adjustment.permissions.canDecide
  const difference = Number(adjustment.revisedNetTotal) - Number(adjustment.currentNetTotal)

  const close = () => {
    setDialog(null)
    decide.reset()
  }

  const submit = (decision) => (reason) =>
    decide.mutate(
      { decision, reason },
      {
        onSuccess: (updated) => {
          close()
          toast.success(decision === 'approve' ? `Request ${updated.adjustmentNo} was approved and the invoice was updated.` : `Request ${updated.adjustmentNo} was rejected.`)
        },
      },
    )

  return (
    <>
      <PageHeader
        title={`Adjustment request ${adjustment.adjustmentNo}`}
        tabTitle={adjustment.adjustmentNo}
        description={`Asked by ${adjustment.requestedByName} on ${formatDateTime(adjustment.createdAt)}`}
        back={{ to: paths.adjustments, label: 'Invoice adjustments' }}
        badges={<StatusBadge kind="adjustment" value={adjustment.status} />}
        actions={
          canDecide && (
            <>
              <Button variant="dangerOutline" icon={X} onClick={() => setDialog('reject')}>
                Reject
              </Button>
              <Button icon={Check} onClick={() => setDialog('approve')}>
                Approve
              </Button>
            </>
          )
        }
      />

      <div className="mb-6 space-y-3">
        {adjustment.needsMoreStock && (
          <Alert tone="warning" icon={AlertTriangle} title="This request increases quantities">
            Approving it means Warehouse must issue more items. Warehouse is told automatically. Check with them first if you are not sure.
          </Alert>
        )}
        {adjustment.status === 'approved' && (
          <Alert tone="success" title={`Approved by ${adjustment.decidedByName} on ${formatDateTime(adjustment.decidedAt)}`}>
            The invoice net total changed from {formatMoney(adjustment.oldNetTotal)} to {formatMoney(adjustment.newNetTotal)} and its revision went up.
          </Alert>
        )}
        {adjustment.status === 'rejected' && (
          <Alert tone="danger" title={`Rejected by ${adjustment.decidedByName} on ${formatDateTime(adjustment.decidedAt)}`}>
            Reason: {adjustment.rejectionReason}
          </Alert>
        )}
      </div>

      <Card className="mb-6">
        <CardHeader title="Request details" />
        <CardBody>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Invoice">
              <Link to={paths.invoice(adjustment.invoiceId)} className="font-medium text-brand-700 hover:underline">
                {adjustment.invoiceNo}
              </Link>{' '}
              <span className="text-slate-500">(rev. {adjustment.invoiceRevision})</span>
            </Detail>
            <Detail label="Order">{adjustment.orderNo}</Detail>
            <Detail label="Customer">{adjustment.customerName}</Detail>
            <Detail label="Route">{adjustment.routeName}</Detail>
            <Detail label="Reason given by the sales rep" className="sm:col-span-2 lg:col-span-4">
              {adjustment.reason}
            </Detail>
          </dl>
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader title="Requested changes" description="Prices stay the same as on the invoice; only quantities change." />
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th scope="col" className="px-5 py-3 text-left">Product</th>
                  <th scope="col" className="px-5 py-3 text-right">Invoiced qty</th>
                  <th scope="col" className="px-5 py-3 text-right">Requested qty</th>
                  <th scope="col" className="px-5 py-3 text-right">Line net now</th>
                  <th scope="col" className="px-5 py-3 text-right">Line net after</th>
                  <th scope="col" className="px-5 py-3 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adjustment.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{item.productName}</p>
                      <p className="text-xs text-slate-500">
                        {item.productCode} · {item.unit}
                        {item.isFreeIssue && ' · free issue'}
                      </p>
                      {item.reason && <p className="mt-1 text-xs text-slate-600">{item.reason}</p>}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatNumber(item.originalQty)}</td>
                    <td className={cn('px-5 py-3 text-right font-medium tabular-nums', item.requestedQty > item.originalQty ? 'text-amber-700' : 'text-emerald-700')}>
                      {formatNumber(item.requestedQty)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatMoney(item.originalLineNet)}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatMoney(item.requestedLineNet)}</td>
                    <td className="px-5 py-3 text-right">
                      <Difference value={item.difference} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="self-start">
          <CardHeader title={adjustment.status === 'pending' ? 'Effect on the invoice' : 'Result'} />
          <CardBody>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Net total now</dt>
                <dd className="tabular-nums text-slate-900">{formatMoney(adjustment.currentNetTotal)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">{adjustment.status === 'pending' ? 'If approved' : 'New net total'}</dt>
                <dd className="font-semibold tabular-nums text-slate-900">{formatMoney(adjustment.revisedNetTotal)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-slate-200 pt-2">
                <dt className="text-slate-600">Change (LKR)</dt>
                <dd>
                  <Difference value={difference} />
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>
      </div>

      <ConfirmDialog
        open={dialog === 'approve'}
        onClose={close}
        title={`Approve ${adjustment.adjustmentNo}?`}
        message={`The invoice ${adjustment.invoiceNo} gets the requested quantities, its amounts are recalculated with the same prices, and its revision goes up. Net total ${formatMoney(adjustment.currentNetTotal)} → ${formatMoney(adjustment.revisedNetTotal)}.`}
        confirmLabel="Approve request"
        loading={decide.isPending}
        error={decide.error}
        onConfirm={submit('approve')}
      />

      <ConfirmDialog
        open={dialog === 'reject'}
        onClose={close}
        title={`Reject ${adjustment.adjustmentNo}?`}
        message="The invoice stays as it is. The sales rep sees your reason."
        confirmLabel="Reject request"
        tone="danger"
        requireReason
        reasonLabel="Reason for rejecting"
        reasonPlaceholder="For example: the goods were already accepted by the shop"
        loading={decide.isPending}
        error={decide.error}
        onConfirm={submit('reject')}
      />
    </>
  )
}

import { Download, Printer, RefreshCcw } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { blobErrorMessage } from '../../../shared/api/errors'
import { Button } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader, Detail } from '../../../shared/ui/Card'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, ErrorState, PageLoader } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { downloadFile, printPdf } from '../../../shared/utils/download'
import { formatDateTime, formatMoney, formatNumber } from '../../../shared/utils/format'
import { useInvoice } from '../api'
import { LineItemsTable } from '../components/LineItemsTable'
import { OrderTotals } from '../components/OrderTotals'
import { StatusBadge } from '../components/StatusBadge'
import { paths } from '../constants'

export default function InvoiceDetailPage() {
  const { id } = useParams()
  const toast = useToast()
  const query = useInvoice(id)
  const [busy, setBusy] = useState('')

  if (query.isLoading) return <PageLoader />
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />
  const invoice = query.data

  const run = async (action, task) => {
    setBusy(action)
    try {
      await task()
    } catch (error) {
      toast.error(await blobErrorMessage(error))
    } finally {
      setBusy('')
    }
  }

  const pdfUrl = `/invoices/${invoice.id}/pdf`
  const pendingAdjustment = invoice.adjustments.find((a) => a.status === 'pending')
  const orderedColumn = [{ key: 'ordered', header: 'Ordered', cell: (l) => formatNumber(l.orderedQty) }]

  return (
    <>
      <PageHeader
        title={`Invoice ${invoice.invoiceNo}`}
        tabTitle={invoice.invoiceNo}
        description={`Created ${formatDateTime(invoice.createdAt)} by ${invoice.createdByName ?? 'System'}`}
        back={{ to: paths.invoices, label: 'Invoices' }}
        badges={
          <>
            {invoice.revision > 1 && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">Revision {invoice.revision}</span>}
            <StatusBadge kind="verification" value={invoice.verificationStatus} />
            <StatusBadge kind="payment" value={invoice.paymentStatus} />
          </>
        }
        actions={
          <>
            <Button variant="secondary" icon={Printer} loading={busy === 'print'} onClick={() => run('print', () => printPdf(pdfUrl))}>
              Print
            </Button>
            <Button icon={Download} loading={busy === 'download'} onClick={() => run('download', () => downloadFile(pdfUrl, { fallbackName: `${invoice.invoiceNo}.pdf` }))}>
              Download PDF
            </Button>
          </>
        }
      />

      {pendingAdjustment && (
        <Alert tone="warning" icon={RefreshCcw} className="mb-6" title="An adjustment request is waiting for your decision">
          <Link to={paths.adjustment(pendingAdjustment.id)} className="font-medium underline">
            Review request {pendingAdjustment.adjustmentNo}
          </Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Billed to" />
            <CardBody>
              <dl className="grid gap-5 sm:grid-cols-2">
                <Detail label="Customer">
                  <Link to={paths.customer(invoice.customerId)} className="font-medium text-brand-700 hover:underline">
                    {invoice.customerName}
                  </Link>{' '}
                  <span className="text-slate-500">({invoice.customerCode})</span>
                </Detail>
                <Detail label="Order">
                  <Link to={paths.order(invoice.orderId)} className="font-medium text-brand-700 hover:underline">
                    {invoice.orderNo}
                  </Link>
                </Detail>
                <Detail label="Contact">{invoice.customerContactNo}</Detail>
                <Detail label="Area / route">
                  {invoice.areaName} / {invoice.routeName}
                </Detail>
                <Detail label="Address" className="sm:col-span-2">{invoice.customerAddress}</Detail>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Invoiced items" description="Quantities are what Warehouse issued; prices were fixed when the order was confirmed." />
            <LineItemsTable lines={invoice.items} extra={orderedColumn} quantityHeader="Invoiced" />
          </Card>

          {invoice.adjustments.length > 0 && (
            <Card>
              <CardHeader title="Adjustment history" description="Requests from the sales rep on this invoice." />
              <ul className="divide-y divide-slate-100">
                {invoice.adjustments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="min-w-0">
                      <Link to={paths.adjustment(a.id)} className="text-sm font-medium text-brand-700 hover:underline">
                        {a.adjustmentNo}
                      </Link>
                      <p className="text-xs text-slate-500">
                        Asked by {a.requestedByName} on {formatDateTime(a.createdAt)}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">{a.reason}</p>
                      {a.status === 'rejected' && a.rejectionReason && <p className="text-sm text-red-700">Rejected: {a.rejectionReason}</p>}
                      {a.status === 'approved' && (
                        <p className="text-sm text-slate-600">
                          Net total {formatMoney(a.oldNetTotal)} → <span className="font-medium">{formatMoney(a.newNetTotal)}</span>
                        </p>
                      )}
                    </div>
                    <StatusBadge kind="adjustment" value={a.status} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card className="self-start">
          <CardHeader title="Totals" />
          <CardBody className="space-y-4">
            <OrderTotals totals={invoice} />
            <p className="text-xs text-slate-500">Verification and payment status are set by the Finance Manager and cannot be changed here.</p>
          </CardBody>
        </Card>
      </div>
    </>
  )
}

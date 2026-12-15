import { ArrowRight, ClipboardList, FilePlus2, Plus, RefreshCcw, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../../shared/auth/useAuth'
import { ButtonLink } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader } from '../../../shared/ui/Card'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { ErrorState, Skeleton } from '../../../shared/ui/States'
import { cn } from '../../../shared/utils/cn'
import { formatDate, formatMoney, formatNumber } from '../../../shared/utils/format'
import { useDashboard } from '../api'
import { SalesTrendChart } from '../components/SalesTrendChart'
import { StatusBadge } from '../components/StatusBadge'
import { ORDER_STATUS, paths } from '../constants'

/** One number with a label, and a link to the list it comes from. */
function StatTile({ label, value, hint, to, tone = 'default' }) {
  const body = (
    <>
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className={cn('mt-2 font-display text-3xl font-bold', tone === 'alert' && Number(value) > 0 ? 'text-amber-700' : 'text-slate-900')}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </>
  )
  return to ? (
    <Link to={to} className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors hover:border-brand-300 hover:bg-brand-50/40">
      {body}
      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-brand-700">
        Open <ArrowRight className="h-3 w-3" aria-hidden="true" />
      </span>
    </Link>
  ) : (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">{body}</div>
  )
}

function WorkItem({ icon: Icon, label, count, to, description }) {
  const waiting = count > 0
  return (
    <Link to={to} className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-slate-50">
      <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', waiting ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500')}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-900">{label}</span>
        <span className="block text-xs text-slate-500">{description}</span>
      </span>
      <span className={cn('text-lg font-semibold tabular-nums', waiting ? 'text-amber-700' : 'text-slate-400')}>{formatNumber(count)}</span>
    </Link>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const query = useDashboard()
  const firstName = user.fullName.split(' ')[0]

  if (query.isError) {
    return (
      <>
        <PageHeader title={`Welcome, ${firstName}`} />
        <Card>
          <ErrorState error={query.error} onRetry={query.refetch} title="The dashboard could not be loaded" />
        </Card>
      </>
    )
  }

  const data = query.data
  const loading = query.isLoading

  return (
    <>
      <PageHeader
        title={`Welcome, ${firstName}`}
        description="Today's sales, the work waiting for you, and the latest orders."
        actions={
          <>
            <ButtonLink variant="secondary" to={paths.deliveryNew} icon={Truck}>
              Schedule delivery
            </ButtonLink>
            <ButtonLink to={paths.orderNew} icon={Plus}>
              New order
            </ButtonLink>
          </>
        }
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Sales today (LKR)" value={formatMoney(data.sales.todayNet)} hint={`${formatNumber(data.sales.todayOrders)} order(s) confirmed today`} />
          <StatTile label="Sales this month (LKR)" value={formatMoney(data.sales.monthNet)} hint={`${formatNumber(data.sales.monthOrders)} order(s) this month`} />
          <StatTile label="Pending orders" value={formatNumber(data.orderCounts.draft)} hint="Saved but not confirmed" to={`${paths.orders}?status=draft`} />
          <StatTile label="Confirmed orders" value={formatNumber(data.orderCounts.confirmed)} hint="With Warehouse or on delivery" to={`${paths.orders}?status=confirmed`} />
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title="Net sales, last 14 days" description="Confirmed and completed orders, by the day they were confirmed." />
          <CardBody>
            {loading ? <Skeleton className="h-60 w-full" /> : <SalesTrendChart data={data.salesTrend} />}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Waiting for you" />
          {loading ? (
            <CardBody className="space-y-3">
              {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
            </CardBody>
          ) : (
            <div className="divide-y divide-slate-100">
              <WorkItem icon={FilePlus2} label="Orders ready to invoice" description="Packed by Warehouse, no invoice yet" count={data.awaitingInvoice} to={`${paths.orders}?invoiceable=true`} />
              <WorkItem icon={RefreshCcw} label="Adjustment requests" description="Sales reps waiting for your decision" count={data.pendingAdjustments} to={`${paths.adjustments}?status=pending`} />
              <WorkItem icon={Truck} label="Deliveries on the way" description="Scheduled, dispatched or in transit" count={data.pendingDeliveries} to={paths.deliveries} />
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Latest orders"
          actions={
            <Link to={paths.orders} className="text-sm font-medium text-brand-700 hover:underline">
              See all orders
            </Link>
          }
        />
        {loading ? (
          <CardBody className="space-y-3">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </CardBody>
        ) : data.recentOrders.length === 0 ? (
          <CardBody>
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              No orders yet. Create the first one.
            </p>
          </CardBody>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.recentOrders.map((order) => (
              <li key={order.id}>
                <Link to={paths.order(order.id)} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors hover:bg-slate-50">
                  <span className="w-32 text-sm font-medium text-slate-900">{order.orderNo}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{order.customerName}</span>
                  <span className="text-xs text-slate-500">{formatDate(order.createdAt)}</span>
                  <StatusBadge kind="order" value={order.status} />
                  <span className="w-28 text-right text-sm font-medium tabular-nums text-slate-900">{formatMoney(order.netTotal)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {!loading && (
        <p className="mt-4 text-center text-xs text-slate-400">
          Order statuses: {Object.values(ORDER_STATUS).map((s) => s.label).join(' · ')}
        </p>
      )}
    </>
  )
}

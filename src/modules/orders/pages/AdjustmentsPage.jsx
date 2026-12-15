import { RefreshCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { Card } from '../../../shared/ui/Card'
import { DataTable } from '../../../shared/ui/DataTable'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Pagination } from '../../../shared/ui/Pagination'
import { Tabs } from '../../../shared/ui/Tabs'
import { formatDateTime, formatMoney } from '../../../shared/utils/format'
import { useAdjustments, useDashboard } from '../api'
import { StatusBadge } from '../components/StatusBadge'
import { paths } from '../constants'

const columns = [
  {
    key: 'adjustmentNo',
    header: 'Request',
    cell: (a) => (
      <div>
        <p className="font-medium text-slate-900">{a.adjustmentNo}</p>
        <p className="text-xs text-slate-500">{formatDateTime(a.createdAt)}</p>
      </div>
    ),
  },
  {
    key: 'invoice',
    header: 'Invoice / order',
    cell: (a) => (
      <div>
        <p className="font-medium text-slate-900">{a.invoiceNo}</p>
        <p className="text-xs text-slate-500">{a.orderNo}</p>
      </div>
    ),
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (a) => (
      <div className="max-w-[200px]">
        <p className="truncate font-medium text-slate-900">{a.customerName}</p>
        <p className="truncate text-xs text-slate-500">{a.routeName}</p>
      </div>
    ),
  },
  { key: 'requestedByName', header: 'Asked by' },
  { key: 'reason', header: 'Reason', cell: (a) => <p className="max-w-xs truncate text-slate-600">{a.reason}</p> },
  {
    key: 'change',
    header: 'Net total change',
    align: 'right',
    cell: (a) =>
      a.status === 'approved' ? (
        <span>
          {formatMoney(a.oldNetTotal)} → <span className="font-medium">{formatMoney(a.newNetTotal)}</span>
        </span>
      ) : (
        <span className="text-slate-400">-</span>
      ),
  },
  { key: 'status', header: 'Status', cell: (a) => <StatusBadge kind="adjustment" value={a.status} /> },
]

export default function AdjustmentsPage() {
  const navigate = useNavigate()
  const [filters, setFilters] = useUrlFilters({ page: 1, status: 'pending' })
  const query = useAdjustments({ ...filters, limit: 20 })
  const pendingCount = useDashboard().data?.pendingAdjustments

  return (
    <>
      <PageHeader
        title="Invoice adjustments"
        description="Sales reps ask for quantity changes on an invoice. You approve or reject each request (FR-13)."
      />
      <Card>
        <Tabs
          label="Request status"
          value={filters.status}
          onChange={(status) => setFilters({ status })}
          tabs={[
            { value: 'pending', label: 'Waiting for me', count: pendingCount },
            { value: 'approved', label: 'Approved' },
            { value: 'rejected', label: 'Rejected' },
            { value: '', label: 'All' },
          ]}
        />
        <DataTable
          caption="Invoice adjustment requests"
          columns={columns}
          rows={query.data?.data}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          onRowClick={(a) => navigate(paths.adjustment(a.id))}
          empty={{
            icon: RefreshCcw,
            title: filters.status === 'pending' ? 'Nothing waiting for you' : 'No requests',
            description:
              filters.status === 'pending'
                ? 'When a sales rep asks to change invoiced quantities, the request appears here.'
                : 'No adjustment requests with this status.',
          }}
        />
        <Pagination meta={query.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>
    </>
  )
}

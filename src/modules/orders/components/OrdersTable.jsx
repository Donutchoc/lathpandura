import { ClipboardList } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '../../../shared/ui/DataTable'
import { formatDate, formatMoney } from '../../../shared/utils/format'
import { paths } from '../constants'
import { StatusBadge } from './StatusBadge'

const ALL_COLUMNS = {
  orderNo: { key: 'orderNo', header: 'Order', cell: (o) => <span className="font-medium text-slate-900">{o.orderNo}</span> },
  createdAt: { key: 'createdAt', header: 'Date', cell: (o) => formatDate(o.createdAt) },
  customer: {
    key: 'customer',
    header: 'Customer',
    cell: (o) => (
      <div className="max-w-[220px]">
        <p className="truncate font-medium text-slate-900">{o.customerName}</p>
        <p className="truncate text-xs text-slate-500">{o.routeName}</p>
      </div>
    ),
  },
  items: { key: 'itemCount', header: 'Items', align: 'right' },
  netTotal: { key: 'netTotal', header: 'Net (LKR)', align: 'right', cell: (o) => formatMoney(o.netTotal) },
  status: { key: 'status', header: 'Order status', cell: (o) => <StatusBadge kind="order" value={o.status} /> },
  warehouse: {
    key: 'warehouseStatus',
    header: 'Warehouse',
    cell: (o) => (o.status === 'confirmed' || o.status === 'completed' ? <StatusBadge kind="warehouse" value={o.warehouseStatus} /> : <span className="text-slate-400">-</span>),
  },
  invoice: { key: 'invoiceNo', header: 'Invoice', cell: (o) => o.invoiceNo ?? <span className="text-slate-400">-</span> },
}

/** The order list used on the Orders page and inside a customer's page. */
export function OrdersTable({ query, show = Object.keys(ALL_COLUMNS), empty }) {
  const navigate = useNavigate()
  return (
    <DataTable
      caption="Orders"
      columns={show.map((key) => ALL_COLUMNS[key])}
      rows={query.data?.data}
      loading={query.isLoading}
      fetching={query.isFetching}
      error={query.error}
      onRetry={query.refetch}
      onRowClick={(o) => navigate(paths.order(o.id))}
      empty={{ icon: ClipboardList, title: 'No orders', ...empty }}
    />
  )
}

import { Plus, Truck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { ButtonLink } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { DataTable } from '../../../shared/ui/DataTable'
import { Input } from '../../../shared/ui/Field'
import { FilterBar, FilterField } from '../../../shared/ui/FilterBar'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Pagination } from '../../../shared/ui/Pagination'
import { SearchInput } from '../../../shared/ui/SearchInput'
import { formatDate } from '../../../shared/utils/format'
import { useDeliveries } from '../api'
import { OptionSelect, RouteSelect } from '../components/Selects'
import { StatusBadge } from '../components/StatusBadge'
import { DELIVERY_STATUS, optionsOf, paths } from '../constants'

const DEFAULTS = { page: 1, search: '', status: '', routeId: '', from: '', to: '', order: 'desc' }

const columns = [
  { key: 'deliveryNo', header: 'Delivery', cell: (d) => <span className="font-medium text-slate-900">{d.deliveryNo}</span> },
  { key: 'scheduledDate', header: 'Date', cell: (d) => formatDate(d.scheduledDate) },
  { key: 'route', header: 'Route', cell: (d) => (<div><p>{d.routeName}</p><p className="text-xs text-slate-500">{d.areaName}</p></div>) },
  { key: 'vehicle', header: 'Vehicle', cell: (d) => (<div><p>{d.vehicleRegNo}</p><p className="text-xs text-slate-500">{d.vehicleType}</p></div>) },
  { key: 'driverName', header: 'Driver' },
  { key: 'salesRepName', header: 'Sales rep', cell: (d) => d.salesRepName ?? <span className="text-slate-400">-</span> },
  { key: 'orderCount', header: 'Orders', align: 'right' },
  { key: 'status', header: 'Status', cell: (d) => <StatusBadge kind="delivery" value={d.status} /> },
]

export default function DeliveriesPage() {
  const navigate = useNavigate()
  const [filters, setFilters, resetFilters, isFiltered] = useUrlFilters(DEFAULTS)
  const query = useDeliveries({ ...filters, limit: 20 })

  return (
    <>
      <PageHeader
        title="Deliveries"
        description="Plan delivery runs for confirmed orders and follow them until they are delivered."
        actions={<ButtonLink to={paths.deliveryNew} icon={Plus}>Schedule delivery</ButtonLink>}
      />
      <Card>
        <FilterBar onReset={resetFilters} isFiltered={isFiltered}>
          <FilterField label="Search" className="w-full sm:w-56">
            <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Delivery number" />
          </FilterField>
          <FilterField label="Status">
            <OptionSelect options={optionsOf(DELIVERY_STATUS)} value={filters.status} onChange={(status) => setFilters({ status })} placeholder="Any" />
          </FilterField>
          <FilterField label="Route">
            <RouteSelect value={filters.routeId} onChange={(routeId) => setFilters({ routeId })} />
          </FilterField>
          <FilterField label="From" className="w-full sm:w-40">
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilters({ from: e.target.value })} />
          </FilterField>
          <FilterField label="To" className="w-full sm:w-40">
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters({ to: e.target.value })} />
          </FilterField>
          <FilterField label="Order" className="w-full sm:w-40">
            <OptionSelect
              options={[{ value: 'desc', label: 'Newest first' }, { value: 'asc', label: 'Oldest first' }]}
              value={filters.order}
              onChange={(order) => setFilters({ order })}
              placeholder="Newest first"
            />
          </FilterField>
        </FilterBar>
        <DataTable
          caption="Deliveries"
          columns={columns}
          rows={query.data?.data}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          onRowClick={(d) => navigate(paths.delivery(d.id))}
          empty={{
            icon: Truck,
            title: isFiltered ? 'No deliveries match these filters' : 'No deliveries yet',
            description: isFiltered ? 'Try a different search or clear the filters.' : 'Schedule a delivery run for confirmed orders of one route.',
            action: !isFiltered && <ButtonLink to={paths.deliveryNew} icon={Plus}>Schedule delivery</ButtonLink>,
          }}
        />
        <Pagination meta={query.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>
    </>
  )
}

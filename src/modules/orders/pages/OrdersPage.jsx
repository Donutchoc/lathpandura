import { Plus } from 'lucide-react'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { ButtonLink } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { Input } from '../../../shared/ui/Field'
import { FilterBar, FilterField } from '../../../shared/ui/FilterBar'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Pagination } from '../../../shared/ui/Pagination'
import { SearchInput } from '../../../shared/ui/SearchInput'
import { Tabs } from '../../../shared/ui/Tabs'
import { useDashboard, useOrders } from '../api'
import { OrdersTable } from '../components/OrdersTable'
import { OptionSelect, RouteSelect } from '../components/Selects'
import { WAREHOUSE_STATUS, optionsOf, paths } from '../constants'

const DEFAULTS = { page: 1, status: '', search: '', routeId: '', warehouseStatus: '', from: '', to: '', invoiceable: '' }

export default function OrdersPage() {
  const [filters, setFilters, resetFilters, isFiltered] = useUrlFilters(DEFAULTS)
  const query = useOrders({ ...filters, limit: 20 })
  const counts = useDashboard().data?.orderCounts

  const tabs = [
    { value: '', label: 'All' },
    { value: 'draft', label: 'Pending', count: counts?.draft },
    { value: 'confirmed', label: 'Confirmed', count: counts?.confirmed },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ]

  return (
    <>
      <PageHeader
        title="Orders"
        description="Create orders, confirm them, and follow them through the warehouse."
        actions={<ButtonLink to={paths.orderNew} icon={Plus}>New order</ButtonLink>}
      />
      <Card>
        <Tabs label="Order status" tabs={tabs} value={filters.status} onChange={(status) => setFilters({ status, invoiceable: '' })} />
        <FilterBar onReset={resetFilters} isFiltered={isFiltered}>
          <FilterField label="Search" className="w-full sm:w-64">
            <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Order number or shop name" />
          </FilterField>
          <FilterField label="Route">
            <RouteSelect value={filters.routeId} onChange={(routeId) => setFilters({ routeId })} />
          </FilterField>
          <FilterField label="Warehouse">
            <OptionSelect options={optionsOf(WAREHOUSE_STATUS)} value={filters.warehouseStatus} onChange={(warehouseStatus) => setFilters({ warehouseStatus })} placeholder="Any" />
          </FilterField>
          <FilterField label="From" className="w-full sm:w-40">
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilters({ from: e.target.value })} />
          </FilterField>
          <FilterField label="To" className="w-full sm:w-40">
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters({ to: e.target.value })} />
          </FilterField>
          <label className="mb-2 flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 accent-brand-700" checked={filters.invoiceable === 'true'} onChange={(e) => setFilters({ invoiceable: e.target.checked ? 'true' : '', status: '' })} />
            Ready to invoice
          </label>
        </FilterBar>
        <OrdersTable
          query={query}
          empty={{
            title: isFiltered ? 'No orders match these filters' : 'No orders yet',
            description: isFiltered ? 'Try a different search or clear the filters.' : 'Create the first order for a customer.',
            action: !isFiltered && <ButtonLink to={paths.orderNew} icon={Plus}>New order</ButtonLink>,
          }}
        />
        <Pagination meta={query.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>
    </>
  )
}

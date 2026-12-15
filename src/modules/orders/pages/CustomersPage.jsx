import { Plus, Store } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { ButtonLink } from '../../../shared/ui/Button'
import { Card } from '../../../shared/ui/Card'
import { DataTable } from '../../../shared/ui/DataTable'
import { FilterBar, FilterField } from '../../../shared/ui/FilterBar'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Pagination } from '../../../shared/ui/Pagination'
import { SearchInput } from '../../../shared/ui/SearchInput'
import { useCustomerLookups, useCustomers } from '../api'
import { ActiveBadge } from '../components/StatusBadge'
import { AreaSelect, OptionSelect, RouteSelect } from '../components/Selects'
import { paths } from '../constants'

const DEFAULTS = { page: 1, search: '', channelCode: '', typeCode: '', areaId: '', routeId: '', isActive: 'true' }

const columns = [
  { key: 'code', header: 'Code', cell: (c) => <span className="font-medium text-slate-900">{c.code}</span> },
  {
    key: 'shopName',
    header: 'Shop',
    cell: (c) => (
      <div className="max-w-xs">
        <p className="truncate font-medium text-slate-900">{c.shopName}</p>
        <p className="truncate text-xs text-slate-500">{c.address}</p>
      </div>
    ),
  },
  { key: 'contactNo', header: 'Contact' },
  { key: 'route', header: 'Area / route', cell: (c) => (<div><p>{c.routeName}</p><p className="text-xs text-slate-500">{c.areaName}</p></div>) },
  { key: 'channel', header: 'Channel / type', cell: (c) => (<div><p>{c.channelName}</p><p className="text-xs text-slate-500">{c.typeName}</p></div>) },
  { key: 'isActive', header: 'Status', cell: (c) => <ActiveBadge isActive={c.isActive} /> },
]

export default function CustomersPage() {
  const navigate = useNavigate()
  const [filters, setFilters, resetFilters, isFiltered] = useUrlFilters(DEFAULTS)
  const lookups = useCustomerLookups()
  const query = useCustomers({ ...filters, isActive: filters.isActive === 'all' ? '' : filters.isActive, limit: 20 })

  const toOptions = (list = []) => list.map((x) => ({ value: x.code, label: x.name }))

  return (
    <>
      <PageHeader
        title="Customers"
        description="Shops that buy from the company. Each customer belongs to one area and one sales route."
        actions={<ButtonLink to={paths.customerNew} icon={Plus}>Register customer</ButtonLink>}
      />
      <Card>
        <FilterBar onReset={resetFilters} isFiltered={isFiltered}>
          <FilterField label="Search" className="w-full sm:w-64">
            <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Shop name, code or phone" />
          </FilterField>
          <FilterField label="Area">
            <AreaSelect value={filters.areaId} onChange={(areaId) => setFilters({ areaId, routeId: '' })} />
          </FilterField>
          <FilterField label="Route">
            <RouteSelect areaId={filters.areaId} value={filters.routeId} onChange={(routeId) => setFilters({ routeId })} />
          </FilterField>
          <FilterField label="Channel">
            <OptionSelect options={toOptions(lookups.data?.channels)} value={filters.channelCode} onChange={(channelCode) => setFilters({ channelCode })} placeholder="All channels" />
          </FilterField>
          <FilterField label="Type" className="w-full sm:w-36">
            <OptionSelect options={toOptions(lookups.data?.types)} value={filters.typeCode} onChange={(typeCode) => setFilters({ typeCode })} placeholder="All types" />
          </FilterField>
          <FilterField label="Status" className="w-full sm:w-36">
            <OptionSelect
              options={[{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }]}
              value={filters.isActive === 'all' ? '' : filters.isActive}
              onChange={(v) => setFilters({ isActive: v || 'all' })}
              placeholder="All"
            />
          </FilterField>
        </FilterBar>
        <DataTable
          caption="Customers"
          columns={columns}
          rows={query.data?.data}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          onRowClick={(c) => navigate(paths.customer(c.id))}
          empty={{
            icon: Store,
            title: isFiltered ? 'No customers match these filters' : 'No customers yet',
            description: isFiltered ? 'Try a different search or clear the filters.' : 'Register the first customer to start taking orders.',
            action: !isFiltered && <ButtonLink to={paths.customerNew} icon={Plus}>Register customer</ButtonLink>,
          }}
        />
        <Pagination meta={query.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>
    </>
  )
}

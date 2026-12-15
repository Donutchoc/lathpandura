import { Info, MapPinned, Route as RouteIcon, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { Card, CardHeader } from '../../../shared/ui/Card'
import { DataTable } from '../../../shared/ui/DataTable'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, ErrorState, Skeleton } from '../../../shared/ui/States'
import { Tabs } from '../../../shared/ui/Tabs'
import { cn } from '../../../shared/utils/cn'
import { formatDate, formatNumber } from '../../../shared/utils/format'
import { useAreas, useAssignments, useRoutes } from '../api'
import { paths } from '../constants'

function AreaList({ selected, onSelect }) {
  const { data: areas, isLoading, error, refetch } = useAreas()
  if (error) return <ErrorState error={error} onRetry={refetch} />
  return (
    <ul className="divide-y divide-slate-100">
      <li>
        <button type="button" onClick={() => onSelect('')} className={cn('flex w-full items-center justify-between px-5 py-3 text-left text-sm hover:bg-slate-50', !selected && 'bg-brand-50 font-semibold text-brand-800')}>
          All areas
        </button>
      </li>
      {isLoading && Array.from({ length: 3 }, (_, i) => <li key={i} className="px-5 py-3"><Skeleton className="h-5 w-40" /></li>)}
      {areas?.map((area) => (
        <li key={area.id}>
          <button
            type="button"
            onClick={() => onSelect(String(area.id))}
            aria-pressed={selected === String(area.id)}
            className={cn('flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50', selected === String(area.id) && 'bg-brand-50')}
          >
            <span>
              <span className={cn('block text-sm', selected === String(area.id) ? 'font-semibold text-brand-800' : 'font-medium text-slate-900')}>{area.name}</span>
              <span className="block text-xs text-slate-500">{area.code}</span>
            </span>
            <span className="text-right text-xs text-slate-500">
              {area.routeCount} routes
              <br />
              {formatNumber(area.customerCount)} customers
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

const routeColumns = [
  { key: 'code', header: 'Code', cell: (r) => <span className="font-medium text-slate-900">{r.code}</span> },
  { key: 'name', header: 'Route' },
  { key: 'areaName', header: 'Area' },
  { key: 'salesRepName', header: 'Sales rep', cell: (r) => r.salesRepName ?? <span className="text-amber-700">Not assigned</span> },
  {
    key: 'customerCount',
    header: 'Customers',
    align: 'right',
    cell: (r) => (
      <Link to={`${paths.customers}?routeId=${r.id}`} className="font-medium text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>
        {formatNumber(r.customerCount)}
      </Link>
    ),
  },
]

const assignmentColumns = [
  { key: 'salesRepName', header: 'Sales rep', cell: (a) => (<div><p className="font-medium text-slate-900">{a.salesRepName}</p><p className="text-xs text-slate-500">{a.salesRepPhone ?? ''}</p></div>) },
  { key: 'route', header: 'Route', cell: (a) => `${a.routeName} (${a.routeCode})` },
  { key: 'areaName', header: 'Area' },
  { key: 'assignedFrom', header: 'Since', cell: (a) => formatDate(a.assignedFrom) },
]

export default function RoutesPage() {
  const [filters, setFilters] = useUrlFilters({ areaId: '', view: 'routes' })
  const routes = useRoutes(filters.areaId)
  const assignments = useAssignments({ enabled: filters.view === 'assignments' })
  const assignmentRows = assignments.data?.filter((a) => !filters.areaId || String(a.areaId) === filters.areaId)

  return (
    <>
      <PageHeader title="Areas & routes" description="Where customers are and which sales rep covers each route." />
      <Alert tone="info" icon={Info} className="mb-6">
        Areas, routes and sales rep assignments are managed by the Administrator. This page is read-only.
      </Alert>
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="self-start">
          <CardHeader title={<span className="flex items-center gap-2"><MapPinned className="h-4 w-4 text-slate-400" aria-hidden="true" />Areas</span>} />
          <AreaList selected={filters.areaId} onSelect={(areaId) => setFilters({ areaId })} />
        </Card>
        <Card>
          <Tabs
            label="View"
            value={filters.view}
            onChange={(view) => setFilters({ view })}
            tabs={[
              { value: 'routes', label: 'Sales routes', count: routes.data?.length },
              { value: 'assignments', label: 'Sales rep assignments' },
            ]}
          />
          {filters.view === 'routes' ? (
            <DataTable
              caption="Sales routes"
              columns={routeColumns}
              rows={routes.data}
              loading={routes.isLoading}
              error={routes.error}
              onRetry={routes.refetch}
              empty={{ icon: RouteIcon, title: 'No routes in this area', description: 'Ask the Administrator to add sales routes.' }}
            />
          ) : (
            <DataTable
              caption="Sales rep assignments"
              columns={assignmentColumns}
              rows={assignmentRows}
              loading={assignments.isLoading}
              error={assignments.error}
              onRetry={assignments.refetch}
              empty={{ icon: UsersRound, title: 'No assignments', description: 'No sales rep is assigned to a route in this area.' }}
            />
          )}
        </Card>
      </div>
    </>
  )
}

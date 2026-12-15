import { ScrollText, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { Badge } from '../../../shared/ui/Badge'
import { Card } from '../../../shared/ui/Card'
import { DataTable } from '../../../shared/ui/DataTable'
import { Input } from '../../../shared/ui/Field'
import { FilterBar, FilterField } from '../../../shared/ui/FilterBar'
import { Modal } from '../../../shared/ui/Modal'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Pagination } from '../../../shared/ui/Pagination'
import { SearchInput } from '../../../shared/ui/SearchInput'
import { Alert } from '../../../shared/ui/States'
import { formatDateTime, humanize } from '../../../shared/utils/format'
import { useAuditLogs } from '../api'
import { OptionSelect } from '../components/Selects'
import { entityPath } from '../constants'

const DEFAULTS = { page: 1, search: '', entityType: '', from: '', to: '' }

const ENTITY_OPTIONS = [
  { value: 'customer', label: 'Customers' },
  { value: 'sales_order', label: 'Orders' },
  { value: 'invoice', label: 'Invoices' },
  { value: 'delivery', label: 'Deliveries' },
  { value: 'invoice_adjustment', label: 'Invoice adjustments' },
]

const ACTION_TONES = { create: 'green', confirm: 'blue', approve: 'green', update: 'gray', schedule: 'blue', reschedule: 'amber', generate: 'blue', cancel: 'red', reject: 'red', deactivate: 'red' }
const toneFor = (action) => ACTION_TONES[action.split('.')[1]] ?? 'gray'

export default function AuditLogPage() {
  const [filters, setFilters, resetFilters, isFiltered] = useUrlFilters(DEFAULTS)
  const query = useAuditLogs({ ...filters, limit: 20 })
  const [details, setDetails] = useState(null)

  const columns = [
    { key: 'createdAt', header: 'When', cell: (l) => formatDateTime(l.createdAt) },
    { key: 'actorName', header: 'Who', cell: (l) => <span className="font-medium text-slate-900">{l.actorName}</span> },
    { key: 'action', header: 'What', cell: (l) => <Badge tone={toneFor(l.action)}>{humanize(l.action)}</Badge> },
    {
      key: 'entity',
      header: 'Record',
      cell: (l) => {
        const path = entityPath(l.entityType, l.entityId)
        return (
          <div>
            {path ? (
              <Link to={path} className="font-medium text-brand-700 hover:underline">
                {l.entityLabel ?? `#${l.entityId}`}
              </Link>
            ) : (
              <span className="font-medium text-slate-900">{l.entityLabel ?? `#${l.entityId}`}</span>
            )}
            <p className="text-xs text-slate-500">{humanize(l.entityType)}</p>
          </div>
        )
      },
    },
    {
      key: 'details',
      header: 'Details',
      cell: (l) =>
        l.details ? (
          <button type="button" onClick={() => setDetails(l)} className="text-sm font-medium text-brand-700 hover:underline">
            View
          </button>
        ) : (
          <span className="text-slate-400">-</span>
        ),
    },
  ]

  return (
    <>
      <PageHeader title="Audit log" description="Who did what, and when. Records cannot be changed or deleted (FR-16)." />
      <Alert tone="info" icon={ShieldCheck} className="mb-6">
        This log covers customers, orders, invoices, deliveries and adjustments, plus your own account activity. The database itself refuses any change to it.
      </Alert>
      <Card>
        <FilterBar onReset={resetFilters} isFiltered={isFiltered}>
          <FilterField label="Search" className="w-full sm:w-64">
            <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Record number, person or action" />
          </FilterField>
          <FilterField label="Record type">
            <OptionSelect options={ENTITY_OPTIONS} value={filters.entityType} onChange={(entityType) => setFilters({ entityType })} placeholder="All types" />
          </FilterField>
          <FilterField label="From" className="w-full sm:w-40">
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilters({ from: e.target.value })} />
          </FilterField>
          <FilterField label="To" className="w-full sm:w-40">
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters({ to: e.target.value })} />
          </FilterField>
        </FilterBar>
        <DataTable
          caption="Audit log"
          columns={columns}
          rows={query.data?.data}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          empty={{ icon: ScrollText, title: 'No activity found', description: isFiltered ? 'Try a different search or clear the filters.' : 'Actions will appear here as work is done.' }}
        />
        <Pagination meta={query.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>

      <Modal open={Boolean(details)} onClose={() => setDetails(null)} title={details ? humanize(details.action) : ''} description={details ? `${details.entityLabel ?? ''} · ${formatDateTime(details.createdAt)} · ${details.actorName}` : ''}>
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{JSON.stringify(details?.details, null, 2)}</pre>
      </Modal>
    </>
  )
}

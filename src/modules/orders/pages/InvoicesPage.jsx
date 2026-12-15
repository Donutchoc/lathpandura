import { FileText } from 'lucide-react'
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
import { formatDate, formatMoney } from '../../../shared/utils/format'
import { useInvoices } from '../api'
import { OptionSelect } from '../components/Selects'
import { StatusBadge } from '../components/StatusBadge'
import { PAYMENT_STATUS, VERIFICATION_STATUS, optionsOf, paths } from '../constants'

const DEFAULTS = { page: 1, search: '', verificationStatus: '', paymentStatus: '', from: '', to: '' }

const columns = [
  {
    key: 'invoiceNo',
    header: 'Invoice',
    cell: (i) => (
      <div>
        <p className="font-medium text-slate-900">{i.invoiceNo}</p>
        <p className="text-xs text-slate-500">{i.orderNo}</p>
      </div>
    ),
  },
  { key: 'createdAt', header: 'Date', cell: (i) => formatDate(i.createdAt) },
  {
    key: 'customer',
    header: 'Customer',
    cell: (i) => (
      <div className="max-w-[220px]">
        <p className="truncate font-medium text-slate-900">{i.customerName}</p>
        <p className="truncate text-xs text-slate-500">{i.routeName}</p>
      </div>
    ),
  },
  { key: 'revision', header: 'Rev.', align: 'right', cell: (i) => (i.revision > 1 ? `v${i.revision}` : '-') },
  { key: 'netTotal', header: 'Net (LKR)', align: 'right', cell: (i) => formatMoney(i.netTotal) },
  { key: 'verificationStatus', header: 'Finance check', cell: (i) => <StatusBadge kind="verification" value={i.verificationStatus} /> },
  { key: 'paymentStatus', header: 'Payment', cell: (i) => <StatusBadge kind="payment" value={i.paymentStatus} /> },
]

export default function InvoicesPage() {
  const navigate = useNavigate()
  const [filters, setFilters, resetFilters, isFiltered] = useUrlFilters(DEFAULTS)
  const query = useInvoices({ ...filters, limit: 20 })

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Invoices created from packed orders. Verification and payment are updated by Finance."
        actions={<ButtonLink variant="secondary" to={`${paths.orders}?invoiceable=true`}>Orders ready to invoice</ButtonLink>}
      />
      <Card>
        <FilterBar onReset={resetFilters} isFiltered={isFiltered}>
          <FilterField label="Search" className="w-full sm:w-64">
            <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Invoice, order or shop name" />
          </FilterField>
          <FilterField label="Finance check">
            <OptionSelect options={optionsOf(VERIFICATION_STATUS)} value={filters.verificationStatus} onChange={(verificationStatus) => setFilters({ verificationStatus })} placeholder="Any" />
          </FilterField>
          <FilterField label="Payment">
            <OptionSelect options={optionsOf(PAYMENT_STATUS)} value={filters.paymentStatus} onChange={(paymentStatus) => setFilters({ paymentStatus })} placeholder="Any" />
          </FilterField>
          <FilterField label="From" className="w-full sm:w-40">
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilters({ from: e.target.value })} />
          </FilterField>
          <FilterField label="To" className="w-full sm:w-40">
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters({ to: e.target.value })} />
          </FilterField>
        </FilterBar>
        <DataTable
          caption="Invoices"
          columns={columns}
          rows={query.data?.data}
          loading={query.isLoading}
          fetching={query.isFetching}
          error={query.error}
          onRetry={query.refetch}
          onRowClick={(i) => navigate(paths.invoice(i.id))}
          empty={{
            icon: FileText,
            title: isFiltered ? 'No invoices match these filters' : 'No invoices yet',
            description: isFiltered ? 'Try a different search or clear the filters.' : 'An invoice is created from a confirmed order once Warehouse has packed it.',
            action: !isFiltered && <ButtonLink to={`${paths.orders}?invoiceable=true`}>See orders ready to invoice</ButtonLink>,
          }}
        />
        <Pagination meta={query.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>
    </>
  )
}

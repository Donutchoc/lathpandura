import { BarChart3, Download, FileText } from 'lucide-react'
import { useState } from 'react'
import { blobErrorMessage } from '../../../shared/api/errors'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { Button } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader } from '../../../shared/ui/Card'
import { DataTable } from '../../../shared/ui/DataTable'
import { Input } from '../../../shared/ui/Field'
import { FilterBar, FilterField } from '../../../shared/ui/FilterBar'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Tabs } from '../../../shared/ui/Tabs'
import { useToast } from '../../../shared/ui/useToast'
import { downloadFile } from '../../../shared/utils/download'
import { addDays, formatMoney, formatNumber, startOfMonth, todayIso } from '../../../shared/utils/format'
import { REPORT_URLS, cleanParams, useBrands, useCategories, useReport } from '../api'
import { OptionSelect, RouteSelect } from '../components/Selects'
import { paths } from '../constants'

const GROUPS = [
  { value: 'day', label: 'By day' },
  { value: 'week', label: 'By week' },
  { value: 'month', label: 'By month' },
  { value: 'customer', label: 'By customer' },
  { value: 'route', label: 'By route' },
  { value: 'brand', label: 'By brand' },
  { value: 'category', label: 'By category' },
  { value: 'product', label: 'By product' },
]

const REPORTS = [
  { value: 'sales', label: 'Sales' },
  { value: 'order-status', label: 'Order status' },
  { value: 'delivery-status', label: 'Delivery status' },
]

const today = todayIso()
const PRESETS = [
  { label: 'Last 7 days', from: () => addDays(today, -6), to: () => today },
  { label: 'Last 30 days', from: () => addDays(today, -29), to: () => today },
  { label: 'This month', from: () => startOfMonth(today), to: () => today },
  { label: 'Last 90 days', from: () => addDays(today, -89), to: () => today },
]

const DEFAULTS = {
  type: 'sales',
  groupBy: 'day',
  from: addDays(today, -29),
  to: today,
  routeId: '',
  brandId: '',
  categoryId: '',
}

const cell = (column, row) => {
  const value = row[column.key]
  if (value === '' || value == null) return column.numeric ? '-' : ''
  if (column.money) return formatMoney(value)
  return column.numeric ? formatNumber(value) : value
}

export default function ReportsPage() {
  const toast = useToast()
  const [filters, setFilters] = useUrlFilters(DEFAULTS)
  const [busy, setBusy] = useState('')
  const brands = useBrands()
  const categories = useCategories()

  const isSales = filters.type === 'sales'
  const params = isSales
    ? { groupBy: filters.groupBy, from: filters.from, to: filters.to, routeId: filters.routeId, brandId: filters.brandId, categoryId: filters.categoryId }
    : { from: filters.from, to: filters.to }
  const rangeValid = Boolean(filters.from && filters.to) && filters.from <= filters.to
  const report = useReport(filters.type, params, { enabled: rangeValid })

  const download = async (format) => {
    setBusy(format)
    try {
      await downloadFile(REPORT_URLS[filters.type], { params: { ...cleanParams(params), format }, fallbackName: `${filters.type}.${format}` })
    } catch (error) {
      toast.error(await blobErrorMessage(error))
    } finally {
      setBusy('')
    }
  }

  const columns = (report.data?.columns ?? []).map((column) => ({
    key: column.key,
    header: column.title,
    align: column.numeric ? 'right' : 'left',
    cell: (row) => cell(column, row),
  }))

  const totals = report.data?.totals
  const footer = totals && (
    <tr>
      {(report.data.columns ?? []).map((column, index) => (
        <td key={column.key} className={`px-4 py-3 ${column.numeric ? 'text-right tabular-nums' : ''}`}>
          {index === 0 ? totals.label : cell(column, totals)}
        </td>
      ))}
    </tr>
  )

  const toOptions = (items = []) => items.map((x) => ({ value: String(x.id), label: x.name }))

  return (
    <>
      <PageHeader
        title="Reports"
        description="Sales and status reports for any period, with CSV and PDF export (FR-15)."
        actions={
          <>
            <Button variant="secondary" icon={Download} loading={busy === 'csv'} disabled={!rangeValid} onClick={() => download('csv')}>
              CSV
            </Button>
            <Button variant="secondary" icon={FileText} loading={busy === 'pdf'} disabled={!rangeValid} onClick={() => download('pdf')}>
              PDF
            </Button>
          </>
        }
      />

      <Card>
        <Tabs label="Report" tabs={REPORTS} value={filters.type} onChange={(type) => setFilters({ type })} />
        <FilterBar>
          <div className="flex flex-wrap gap-1.5 pb-1">
            {PRESETS.map((preset) => {
              const from = preset.from()
              const to = preset.to()
              const active = filters.from === from && filters.to === to
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setFilters({ from, to })}
                  aria-pressed={active}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${active ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>
          <FilterField label="From" className="w-full sm:w-40">
            <Input type="date" value={filters.from} max={filters.to} onChange={(e) => setFilters({ from: e.target.value })} />
          </FilterField>
          <FilterField label="To" className="w-full sm:w-40">
            <Input type="date" value={filters.to} min={filters.from} max={today} onChange={(e) => setFilters({ to: e.target.value })} />
          </FilterField>
          {isSales && (
            <>
              <FilterField label="Group by">
                <OptionSelect options={GROUPS} value={filters.groupBy} onChange={(groupBy) => setFilters({ groupBy })} placeholder="By day" />
              </FilterField>
              <FilterField label="Route">
                <RouteSelect value={filters.routeId} onChange={(routeId) => setFilters({ routeId })} />
              </FilterField>
              <FilterField label="Brand">
                <OptionSelect options={toOptions(brands.data)} value={filters.brandId} onChange={(brandId) => setFilters({ brandId })} placeholder="All brands" />
              </FilterField>
              <FilterField label="Category">
                <OptionSelect options={toOptions(categories.data)} value={filters.categoryId} onChange={(categoryId) => setFilters({ categoryId })} placeholder="All categories" />
              </FilterField>
            </>
          )}
        </FilterBar>

        {!rangeValid ? (
          <CardBody>
            <p className="py-10 text-center text-sm text-slate-500">Choose a period: "From" must be on or before "To", and the range at most 366 days.</p>
          </CardBody>
        ) : (
          <>
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">{report.data?.title ?? 'Report'}</h2>
              <p className="mt-0.5 text-sm text-slate-500">{report.data?.subtitle ?? ''}</p>
            </div>
            <DataTable
              caption={report.data?.title ?? 'Report'}
              columns={columns.length ? columns : [{ key: 'label', header: 'Loading' }]}
              rows={report.data?.rows}
              rowKey={(row, index) => row.label ?? row.status ?? index}
              loading={report.isLoading}
              fetching={report.isFetching}
              error={report.error}
              onRetry={report.refetch}
              footer={footer}
              empty={{
                icon: BarChart3,
                title: 'Nothing to report for this period',
                description: 'No orders match the chosen period and filters. Try a longer period.',
              }}
            />
          </>
        )}
      </Card>

      <p className="mt-4 text-xs text-slate-500">
        Sales reports count confirmed and completed orders. Cancelled orders appear only in the order status report, which you can also see per order in the{' '}
        <a href={paths.orders} className="text-brand-700 hover:underline">
          order list
        </a>
        .
      </p>
    </>
  )
}

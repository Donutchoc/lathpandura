import { cn } from '../../../shared/utils/cn'
import { formatMoney } from '../../../shared/utils/format'

/** Gross, discount, VAT and net. All values come from the server. */
export function OrderTotals({ totals, className, dimmed = false }) {
  const rows = [
    ['Gross amount', totals?.grossTotal],
    ['Discounts', totals?.discountTotal, true],
    ['VAT', totals?.vatTotal],
  ]
  return (
    <dl className={cn('space-y-2 text-sm transition-opacity', dimmed && 'opacity-60', className)}>
      {rows.map(([label, value, negative]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="text-slate-600">{label}</dt>
          <dd className="tabular-nums text-slate-900">
            {negative && Number(value) > 0 ? '- ' : ''}
            {formatMoney(value ?? 0)}
          </dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-slate-200 pt-3 text-base font-semibold">
        <dt className="text-slate-900">Net total (LKR)</dt>
        <dd className="tabular-nums text-slate-900">{formatMoney(totals?.netTotal ?? 0)}</dd>
      </div>
    </dl>
  )
}

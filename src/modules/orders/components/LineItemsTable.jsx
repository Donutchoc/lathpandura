import { Gift } from 'lucide-react'
import { Badge } from '../../../shared/ui/Badge'
import { formatMoney, formatNumber } from '../../../shared/utils/format'

const discountText = (line) => {
  const parts = []
  if (Number(line.promoDiscountPct) > 0) parts.push(`${Number(line.promoDiscountPct)}% promo`)
  if (Number(line.customerDiscountPct) > 0) parts.push(`${Number(line.customerDiscountPct)}% customer`)
  return parts.join(' + ')
}

/**
 * Priced lines of an order or invoice. `extra` adds columns such as issued
 * and delivered quantities: [{ key, header, cell }].
 */
export function LineItemsTable({ lines, extra = [], quantityHeader = 'Qty' }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-max text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <th scope="col" className="px-4 py-3 text-left">Product</th>
            <th scope="col" className="px-4 py-3 text-right">{quantityHeader}</th>
            {extra.map((col) => (
              <th key={col.key} scope="col" className="px-4 py-3 text-right">{col.header}</th>
            ))}
            <th scope="col" className="px-4 py-3 text-right">Unit price</th>
            <th scope="col" className="px-4 py-3 text-right">Gross</th>
            <th scope="col" className="px-4 py-3 text-right">Discount</th>
            <th scope="col" className="px-4 py-3 text-right">VAT</th>
            <th scope="col" className="px-4 py-3 text-right">Net (LKR)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lines.map((line) => (
            <tr key={`${line.productId}-${line.isFreeIssue}`} className={line.isFreeIssue ? 'bg-emerald-50/40' : undefined}>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">{line.productName}</span>
                  {line.isFreeIssue && (
                    <Badge tone="green" dot={false}>
                      <Gift className="h-3 w-3" aria-hidden="true" />
                      Free issue
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {line.productCode} · {line.unit}
                </p>
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{formatNumber(line.quantity)}</td>
              {extra.map((col) => (
                <td key={col.key} className="px-4 py-3 text-right tabular-nums">{col.cell(line)}</td>
              ))}
              <td className="px-4 py-3 text-right tabular-nums">{line.isFreeIssue ? '-' : formatMoney(line.unitPrice)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatMoney(line.grossAmount)}</td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatMoney(line.discountAmount)}
                {discountText(line) && <p className="text-xs text-slate-500">{discountText(line)}</p>}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatMoney(line.vatAmount)}
                {Number(line.vatRate) > 0 && !line.isFreeIssue && <p className="text-xs text-slate-500">{Number(line.vatRate)}%</p>}
              </td>
              <td className="px-4 py-3 text-right font-medium tabular-nums text-slate-900">{formatMoney(line.lineNet)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatNumber } from '../utils/format'
import { Button } from './Button'

/** meta: { page, limit, total } as returned by every list endpoint. */
export function Pagination({ meta, onPageChange }) {
  if (!meta || meta.total === 0) return null
  const { page, limit, total } = meta
  const pages = Math.max(1, Math.ceil(total / limit))
  const first = (page - 1) * limit + 1
  const last = Math.min(page * limit, total)

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600">
      <p>
        Showing <span className="font-medium text-slate-900">{formatNumber(first)}</span>-<span className="font-medium text-slate-900">{formatNumber(last)}</span> of{' '}
        <span className="font-medium text-slate-900">{formatNumber(total)}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <span className="px-1 tabular-nums">
          Page {page} of {pages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}

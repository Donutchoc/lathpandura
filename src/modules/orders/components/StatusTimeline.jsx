import { Skeleton } from '../../../shared/ui/States'
import { formatDateTime } from '../../../shared/utils/format'
import { ORDER_STATUS } from '../constants'

const label = (status) => ORDER_STATUS[status]?.label ?? status

/** Order status changes, oldest first. */
export function StatusTimeline({ query }) {
  if (query.isLoading) return <Skeleton className="h-24 w-full" />
  if (query.isError) return <p className="text-sm text-slate-500">History could not be loaded.</p>
  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-5">
      {query.data.map((h) => (
        <li key={h.id} className="relative">
          <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-brand-500 ring-4 ring-white" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">{h.fromStatus ? `${label(h.fromStatus)} → ${label(h.toStatus)}` : `Created as ${label(h.toStatus)}`}</p>
          <p className="text-xs text-slate-500">
            {formatDateTime(h.changedAt)} · {h.changedByName}
          </p>
          {h.reason && <p className="mt-1 text-sm text-slate-600">“{h.reason}”</p>}
        </li>
      ))}
    </ol>
  )
}

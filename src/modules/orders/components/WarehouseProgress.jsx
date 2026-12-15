import { Check } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'
import { formatDateTime } from '../../../shared/utils/format'
import { WAREHOUSE_FLOW, WAREHOUSE_STATUS } from '../constants'

/** Steps of the warehouse work, read-only (FR-09). */
export function WarehouseProgress({ status, updatedAt }) {
  const current = WAREHOUSE_FLOW.indexOf(status)
  return (
    <div>
      <ol className="grid grid-cols-5 gap-2" aria-label="Warehouse progress">
        {WAREHOUSE_FLOW.map((step, index) => {
          const done = index < current || (index === current && step === 'dispatched')
          const isCurrent = index === current && !done
          return (
            <li key={step} className="flex flex-col items-center text-center" aria-current={isCurrent ? 'step' : undefined}>
              <div className="flex w-full items-center">
                <span className={cn('h-0.5 flex-1', index === 0 ? 'invisible' : index <= current ? 'bg-brand-500' : 'bg-slate-200')} />
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-white',
                    done ? 'bg-brand-600 text-white' : isCurrent ? 'border-2 border-brand-600 bg-white text-brand-700' : 'border-2 border-slate-200 bg-white text-slate-400',
                  )}
                >
                  {done ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
                </span>
                <span className={cn('h-0.5 flex-1', index === WAREHOUSE_FLOW.length - 1 ? 'invisible' : index < current ? 'bg-brand-500' : 'bg-slate-200')} />
              </div>
              <span className={cn('mt-2 text-xs font-medium', index <= current ? 'text-slate-900' : 'text-slate-400')}>
                {WAREHOUSE_STATUS[step].label}
                {done && <span className="sr-only"> (done)</span>}
                {isCurrent && <span className="sr-only"> (current)</span>}
              </span>
            </li>
          )
        })}
      </ol>
      {updatedAt && <p className="mt-4 text-center text-xs text-slate-500">Last update from Warehouse: {formatDateTime(updatedAt)}</p>}
    </div>
  )
}

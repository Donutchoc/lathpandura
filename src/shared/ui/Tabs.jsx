import { cn } from '../utils/cn'

/** tabs: [{ value, label, count }] */
export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-slate-200 px-2">
      {tabs.map((tab) => {
        const selected = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.value)}
            className={cn(
              '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors',
              selected ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800',
            )}
          >
            {tab.label}
            {tab.count != null && (
              <span className={cn('rounded-full px-2 py-0.5 text-xs tabular-nums', selected ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-600')}>{tab.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

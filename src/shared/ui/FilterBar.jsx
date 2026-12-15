import { X } from 'lucide-react'
import { Button } from './Button'

/** One row of filters above a list. */
export function FilterBar({ children, onReset, isFiltered }) {
  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 px-4 py-3">
      {children}
      {isFiltered && (
        <Button variant="ghost" size="sm" icon={X} onClick={onReset} className="mb-1">
          Clear filters
        </Button>
      )}
    </div>
  )
}

/** A small label above a filter control. */
export function FilterField({ label, children, className = 'w-full sm:w-44' }) {
  return (
    <label className={className}>
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  )
}

import { cn } from '../utils/cn'

const CONTROL =
  'block w-full rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 disabled:bg-slate-100 disabled:text-slate-500'
const controlBorder = (invalid) => (invalid ? 'border-red-400' : 'border-slate-300')

/** Label + control + error text. The control goes in as children. */
export function Field({ label, error, hint, required, className, children }) {
  return (
    <label className={cn('block', className)}>
      {label && (
        <span className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="text-red-600" aria-hidden="true"> *</span>}
        </span>
      )}
      {children}
      {error ? (
        <span role="alert" className="mt-1 block text-xs text-red-600">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>
      )}
    </label>
  )
}

export function Input({ invalid, className, ...props }) {
  return <input className={cn(CONTROL, controlBorder(invalid), 'h-10', className)} aria-invalid={invalid || undefined} {...props} />
}

export function Select({ invalid, className, children, ...props }) {
  return (
    <select className={cn(CONTROL, controlBorder(invalid), 'h-10 pr-8', className)} aria-invalid={invalid || undefined} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ invalid, className, rows = 3, ...props }) {
  return <textarea rows={rows} className={cn(CONTROL, controlBorder(invalid), 'py-2', className)} aria-invalid={invalid || undefined} {...props} />
}

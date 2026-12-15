import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../utils/cn'

/** A search box that reports the text 350 ms after the user stops typing. */
export function SearchInput({ value, onChange, placeholder = 'Search', className, label }) {
  const [text, setText] = useState(value ?? '')
  const [lastValue, setLastValue] = useState(value ?? '')

  // The value was changed from outside (for example "Clear filters").
  if ((value ?? '') !== lastValue) {
    setLastValue(value ?? '')
    setText(value ?? '')
  }

  useEffect(() => {
    const trimmed = text.trim()
    if (trimmed === (value ?? '')) return undefined
    const timer = setTimeout(() => onChange(trimmed), 350)
    return () => clearTimeout(timer)
  }, [text, value, onChange])

  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        maxLength={100}
        className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40 [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button type="button" onClick={() => setText('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

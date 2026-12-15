import { Store, X } from 'lucide-react'
import { useCallback, useId, useRef, useState } from 'react'
import { useClickOutside } from '../../../shared/hooks/useClickOutside'
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Field'
import { Spinner } from '../../../shared/ui/States'
import { useCustomers } from '../api'

/** Search and choose an ACTIVE customer. Shows the chosen one as a card. */
export function CustomerPicker({ customer, onChange, disabled }) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const ref = useRef(null)
  const listId = useId()
  const search = useDebouncedValue(text.trim(), 250)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close, open)

  const results = useCustomers({ search, isActive: 'true', limit: 8 }, { enabled: open && !customer })
  const options = results.data?.data ?? []

  const choose = (c) => {
    onChange(c)
    setText('')
    setOpen(false)
  }

  if (customer) {
    return (
      <div className="flex items-start justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50/50 p-4">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700">
            <Store className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="text-sm">
            <p className="font-semibold text-slate-900">
              {customer.shopName} <span className="font-normal text-slate-500">({customer.code})</span>
            </p>
            <p className="text-slate-600">{customer.address}</p>
            <p className="mt-1 text-slate-500">
              {customer.routeName} · {customer.areaName} · {customer.typeName} · {customer.contactNo}
            </p>
          </div>
        </div>
        {!disabled && (
          <Button variant="ghost" size="sm" icon={X} onClick={() => onChange(null)}>
            Change
          </Button>
        )}
      </div>
    )
  }

  const onKeyDown = (event) => {
    if (!open || !options.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => (i + 1) % options.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => (i - 1 + options.length) % options.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(options[Math.min(active, options.length - 1)])
    }
  }

  return (
    <div ref={ref} className="relative">
      <Input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label="Search customer"
        placeholder="Type a shop name, code or phone number"
        value={text}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl">
          {results.isLoading && (
            <li className="flex justify-center py-4"><Spinner /></li>
          )}
          {!results.isLoading && options.length === 0 && (
            <li className="px-4 py-3 text-sm text-slate-500">No active customer matches "{text}".</li>
          )}
          {options.map((c, index) => (
            <li
              key={c.id}
              role="option"
              aria-selected={index === active}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(c)
              }}
              className={`cursor-pointer px-4 py-2.5 text-sm ${index === active ? 'bg-brand-50' : ''}`}
            >
              <p className="font-medium text-slate-900">
                {c.shopName} <span className="font-normal text-slate-500">({c.code})</span>
              </p>
              <p className="text-xs text-slate-500">
                {c.routeName} · {c.areaName} · {c.contactNo}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

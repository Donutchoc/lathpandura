import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Keeps list filters in the address bar, so a filtered list can be
 * bookmarked, shared, and survives the Back button.
 *
 *   const [filters, setFilters, resetFilters] = useUrlFilters({ page: 1, search: '', status: '' })
 *
 * Changing any filter other than `page` goes back to page 1.
 */
export function useUrlFilters(defaults) {
  const [params, setParams] = useSearchParams()
  const defaultsKey = JSON.stringify(defaults)

  const filters = useMemo(() => {
    const base = JSON.parse(defaultsKey)
    const result = { ...base }
    for (const key of Object.keys(base)) {
      const raw = params.get(key)
      if (raw == null) continue
      result[key] = typeof base[key] === 'number' ? Number(raw) || base[key] : raw
    }
    return result
  }, [params, defaultsKey])

  const setFilters = useCallback(
    (changes) => {
      setParams(
        (current) => {
          const base = JSON.parse(defaultsKey)
          const next = new URLSearchParams(current)
          if (!('page' in changes)) next.delete('page')
          for (const [key, value] of Object.entries(changes)) {
            if (value === '' || value == null || value === base[key]) next.delete(key)
            else next.set(key, String(value))
          }
          return next
        },
        { replace: true },
      )
    },
    [setParams, defaultsKey],
  )

  const resetFilters = useCallback(() => setParams({}, { replace: true }), [setParams])
  const isFiltered = useMemo(() => {
    const base = JSON.parse(defaultsKey)
    return Object.keys(base).some((key) => key !== 'page' && String(filters[key]) !== String(base[key]))
  }, [filters, defaultsKey])

  return [filters, setFilters, resetFilters, isFiltered]
}

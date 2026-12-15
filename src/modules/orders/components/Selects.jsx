import { Select } from '../../../shared/ui/Field'
import { useAreas, useRoutes } from '../api'

/** Area dropdown. Areas are managed by Admin, so this only reads them. */
export function AreaSelect({ value, onChange, placeholder = 'All areas', ...rest }) {
  const { data: areas = [], isLoading } = useAreas()
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={isLoading} {...rest}>
      <option value="">{isLoading ? 'Loading...' : placeholder}</option>
      {areas.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </Select>
  )
}

/** Route dropdown, limited to one area when areaId is given. */
export function RouteSelect({ areaId, value, onChange, placeholder = 'All routes', ...rest }) {
  const { data: routes = [], isLoading } = useRoutes(areaId)
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={isLoading} {...rest}>
      <option value="">{isLoading ? 'Loading...' : placeholder}</option>
      {routes.map((r) => (
        <option key={r.id} value={r.id}>
          {r.name} ({r.code})
        </option>
      ))}
    </Select>
  )
}

/** A dropdown for a fixed list of { value, label }. */
export function OptionSelect({ options, value, onChange, placeholder = 'All', ...rest }) {
  return (
    <Select value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  )
}

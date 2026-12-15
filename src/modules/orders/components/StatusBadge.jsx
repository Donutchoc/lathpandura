import { Badge } from '../../../shared/ui/Badge'
import { humanize } from '../../../shared/utils/format'
import { ADJUSTMENT_STATUS, DELIVERY_ORDER_STATUS, DELIVERY_STATUS, ORDER_STATUS, PAYMENT_STATUS, VERIFICATION_STATUS, WAREHOUSE_STATUS } from '../constants'

const MAPS = {
  order: ORDER_STATUS,
  warehouse: WAREHOUSE_STATUS,
  delivery: DELIVERY_STATUS,
  deliveryOrder: DELIVERY_ORDER_STATUS,
  adjustment: ADJUSTMENT_STATUS,
  verification: VERIFICATION_STATUS,
  payment: PAYMENT_STATUS,
}

/** <StatusBadge kind="order" value="confirmed" /> */
export function StatusBadge({ kind, value }) {
  if (!value) return <span className="text-slate-400">-</span>
  const status = MAPS[kind]?.[value]
  return <Badge tone={status?.tone ?? 'gray'}>{status?.label ?? humanize(value)}</Badge>
}

export function ActiveBadge({ isActive }) {
  return <Badge tone={isActive ? 'green' : 'gray'}>{isActive ? 'Active' : 'Inactive'}</Badge>
}

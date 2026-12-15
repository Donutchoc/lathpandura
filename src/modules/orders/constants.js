/**
 * Labels and colours for every status the Orders module shows.
 * The values are the same as in server/src/orders/constants.js.
 * Only "order" status is changed by this module; the others are read-only here.
 */

export const ORDER_STATUS = {
  draft: { label: 'Pending', tone: 'amber' },
  confirmed: { label: 'Confirmed', tone: 'blue' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'red' },
}

// Updated by the Warehouse Manager.
export const WAREHOUSE_STATUS = {
  pending: { label: 'Waiting', tone: 'gray' },
  picking: { label: 'Picking', tone: 'amber' },
  packing: { label: 'Packing', tone: 'amber' },
  packed: { label: 'Packed', tone: 'blue' },
  dispatched: { label: 'Dispatched', tone: 'green' },
}
export const WAREHOUSE_FLOW = ['pending', 'picking', 'packing', 'packed', 'dispatched']

// Updated by the Sales Representative in the mobile app.
export const DELIVERY_STATUS = {
  scheduled: { label: 'Scheduled', tone: 'blue' },
  dispatched: { label: 'Dispatched', tone: 'purple' },
  in_transit: { label: 'In transit', tone: 'purple' },
  partially_delivered: { label: 'Partially delivered', tone: 'amber' },
  delivered: { label: 'Delivered', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
}

export const DELIVERY_ORDER_STATUS = {
  pending: { label: 'Not delivered yet', tone: 'gray' },
  partially_delivered: { label: 'Partially delivered', tone: 'amber' },
  delivered: { label: 'Delivered', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
}

export const ADJUSTMENT_STATUS = {
  pending: { label: 'Waiting for decision', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
}

// Updated by the Finance Manager.
export const VERIFICATION_STATUS = {
  pending: { label: 'Not verified', tone: 'amber' },
  verified: { label: 'Verified', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' },
}
export const PAYMENT_STATUS = {
  unpaid: { label: 'Unpaid', tone: 'gray' },
  partially_paid: { label: 'Partially paid', tone: 'amber' },
  paid: { label: 'Paid', tone: 'green' },
}

export const optionsOf = (map) => Object.entries(map).map(([value, { label }]) => ({ value, label }))

const BASE = '/orders'

/** Every address of the module in one place. */
export const paths = {
  dashboard: `${BASE}/dashboard`,
  customers: `${BASE}/customers`,
  customerNew: `${BASE}/customers/new`,
  customer: (id) => `${BASE}/customers/${id}`,
  customerEdit: (id) => `${BASE}/customers/${id}/edit`,
  routes: `${BASE}/routes`,
  orders: `${BASE}/sales-orders`,
  orderNew: `${BASE}/sales-orders/new`,
  order: (id) => `${BASE}/sales-orders/${id}`,
  orderEdit: (id) => `${BASE}/sales-orders/${id}/edit`,
  invoices: `${BASE}/invoices`,
  invoice: (id) => `${BASE}/invoices/${id}`,
  deliveries: `${BASE}/deliveries`,
  deliveryNew: `${BASE}/deliveries/new`,
  delivery: (id) => `${BASE}/deliveries/${id}`,
  adjustments: `${BASE}/adjustments`,
  adjustment: (id) => `${BASE}/adjustments/${id}`,
  reports: `${BASE}/reports`,
  auditLog: `${BASE}/audit-log`,
  notifications: `${BASE}/notifications`,
  profile: `${BASE}/profile`,
}

/** Where a record of the given type is shown (notifications, audit log). */
export function entityPath(entityType, entityId) {
  if (!entityId) return null
  switch (entityType) {
    case 'customer':
      return paths.customer(entityId)
    case 'sales_order':
      return paths.order(entityId)
    case 'invoice':
      return paths.invoice(entityId)
    case 'delivery':
      return paths.delivery(entityId)
    case 'invoice_adjustment':
      return paths.adjustment(entityId)
    default:
      return null
  }
}

import { BarChart3, ClipboardList, FileText, LayoutDashboard, MapPinned, RefreshCcw, ScrollText, Store, Truck } from 'lucide-react'
import { entityPath, paths } from './constants'

/** Sidebar of the Order Manager. */
export const ORDERS_NAV = [
  { items: [{ to: paths.dashboard, label: 'Dashboard', icon: LayoutDashboard }] },
  {
    title: 'Sales',
    items: [
      { to: paths.orders, label: 'Orders', icon: ClipboardList },
      { to: paths.invoices, label: 'Invoices', icon: FileText },
      { to: paths.adjustments, label: 'Invoice adjustments', icon: RefreshCcw },
    ],
  },
  {
    title: 'Customers',
    items: [
      { to: paths.customers, label: 'Customers', icon: Store },
      { to: paths.routes, label: 'Areas & routes', icon: MapPinned },
    ],
  },
  { title: 'Delivery', items: [{ to: paths.deliveries, label: 'Deliveries', icon: Truck }] },
  {
    title: 'Insights',
    items: [
      { to: paths.reports, label: 'Reports', icon: BarChart3 },
      { to: paths.auditLog, label: 'Audit log', icon: ScrollText },
    ],
  },
]

/** The page a notification opens. */
export const resolveNotificationLink = (notification) =>
  entityPath(notification.entityType, notification.entityId) ?? paths.notifications

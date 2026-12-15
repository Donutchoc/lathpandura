import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '../../shared/layout/AppShell'
import { paths } from './constants'
import { ORDERS_NAV, resolveNotificationLink } from './nav'

// Every page is its own small file, downloaded when it is first opened.
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const CustomersPage = lazy(() => import('./pages/CustomersPage'))
const CustomerFormPage = lazy(() => import('./pages/CustomerFormPage'))
const CustomerDetailPage = lazy(() => import('./pages/CustomerDetailPage'))
const RoutesPage = lazy(() => import('./pages/RoutesPage'))
const OrdersPage = lazy(() => import('./pages/OrdersPage'))
const OrderBuilderPage = lazy(() => import('./pages/OrderBuilderPage'))
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage'))
const InvoicesPage = lazy(() => import('./pages/InvoicesPage'))
const InvoiceDetailPage = lazy(() => import('./pages/InvoiceDetailPage'))
const DeliveriesPage = lazy(() => import('./pages/DeliveriesPage'))
const DeliverySchedulePage = lazy(() => import('./pages/DeliverySchedulePage'))
const DeliveryDetailPage = lazy(() => import('./pages/DeliveryDetailPage'))
const AdjustmentsPage = lazy(() => import('./pages/AdjustmentsPage'))
const AdjustmentDetailPage = lazy(() => import('./pages/AdjustmentDetailPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const AuditLogPage = lazy(() => import('./pages/AuditLogPage'))
const NotificationsPage = lazy(() => import('../../shared/pages/NotificationsPage'))
const ProfilePage = lazy(() => import('../../shared/pages/ProfilePage'))
const NotFoundPage = lazy(() => import('../../shared/pages/NotFoundPage'))

/** Everything under /orders. Mounted in App.jsx for the Order Manager role. */
export default function OrdersModule() {
  return (
    <Routes>
      <Route
        element={
          <AppShell
            moduleName="Order Management"
            nav={ORDERS_NAV}
            profileHref={paths.profile}
            notificationsHref={paths.notifications}
            resolveNotificationLink={resolveNotificationLink}
          />
        }
      >
        <Route index element={<Navigate to={paths.dashboard} replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/new" element={<CustomerFormPage />} />
        <Route path="customers/:id" element={<CustomerDetailPage />} />
        <Route path="customers/:id/edit" element={<CustomerFormPage />} />
        <Route path="routes" element={<RoutesPage />} />

        <Route path="sales-orders" element={<OrdersPage />} />
        <Route path="sales-orders/new" element={<OrderBuilderPage />} />
        <Route path="sales-orders/:id" element={<OrderDetailPage />} />
        <Route path="sales-orders/:id/edit" element={<OrderBuilderPage />} />

        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="invoices/:id" element={<InvoiceDetailPage />} />

        <Route path="deliveries" element={<DeliveriesPage />} />
        <Route path="deliveries/new" element={<DeliverySchedulePage />} />
        <Route path="deliveries/:id" element={<DeliveryDetailPage />} />

        <Route path="adjustments" element={<AdjustmentsPage />} />
        <Route path="adjustments/:id" element={<AdjustmentDetailPage />} />

        <Route path="reports" element={<ReportsPage />} />
        <Route path="audit-log" element={<AuditLogPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFoundPage homeHref={paths.dashboard} />} />
      </Route>
    </Routes>
  )
}

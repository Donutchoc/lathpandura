import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Login from './pages/Login'
import { ProtectedRoute } from './shared/auth/ProtectedRoute'
import { ROLES, homeFor } from './shared/auth/roles'
import { useAuth } from './shared/auth/useAuth'
import { PageLoader } from './shared/ui/States'

// Each module is loaded only when its user opens it.
const OrdersModule = lazy(() => import('./modules/orders/OrdersModule'))
const ComingSoonPage = lazy(() => import('./shared/pages/ComingSoonPage'))

/** Modules that other team members will plug in here, like OrdersModule above. */
const COMING_SOON = [
  { path: '/admin/dashboard', role: ROLES.ADMIN, name: 'Admin' },
  { path: '/sales/dashboard', role: ROLES.SALES_REP, name: 'Sales Rep' },
  { path: '/finance/dashboard', role: ROLES.FINANCE_MANAGER, name: 'Finance Manager' },
  { path: '/warehouse/dashboard', role: ROLES.WAREHOUSE_MANAGER, name: 'Warehouse Manager' },
  { path: '/fleet/dashboard', role: ROLES.FLEET_MANAGER, name: 'Fleet Manager' },
]

function HomeRedirect() {
  const { status, user } = useAuth()
  if (status === 'loading') return <PageLoader fullScreen />
  return <Navigate to={status === 'authenticated' ? homeFor(user.role) : '/login'} replace />
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader fullScreen />}>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          path="/orders/*"
          element={
            <ProtectedRoute role={ROLES.ORDER_MANAGER}>
              <OrdersModule />
            </ProtectedRoute>
          }
        />

        {COMING_SOON.map(({ path, role, name }) => (
          <Route
            key={path}
            path={path}
            element={
              <ProtectedRoute role={role}>
                <ComingSoonPage name={name} />
              </ProtectedRoute>
            }
          />
        ))}

        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </Suspense>
  )
}

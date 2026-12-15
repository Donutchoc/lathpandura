import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PageLoader } from '../ui/States'
import { homeFor } from './roles'
import { useAuth } from './useAuth'

/**
 * Lets only the given role in. This is for a good user experience only:
 * the real protection is on the server, which checks the role on every request.
 */
export function ProtectedRoute({ role, children }) {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <PageLoader fullScreen label="Loading your workspace" />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (role && user.role !== role) return <Navigate to={homeFor(user.role)} replace />
  return children ?? <Outlet />
}

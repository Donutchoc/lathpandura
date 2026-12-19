
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate
} from 'react-router-dom'

import Login from './modules/admin/Login'
import AdminLayout from './modules/admin/AdminLayout'
import DashboardContent from './modules/admin/AdminDashboard'

function AdminDashboard() {
  const navigate = useNavigate()

  const token = sessionStorage.getItem('idms_access_token')
  const user = JSON.parse(
    sessionStorage.getItem('idms_user') || 'null'
  )

  if (!token || !user) {
    return <Navigate to="/login" replace />
  }

  const handleLogout = () => {
    sessionStorage.removeItem('idms_access_token')
    sessionStorage.removeItem('idms_user')

    navigate('/login', { replace: true })
  }

  return (
    <AdminLayout
      user={user}
      onLogout={handleLogout}
    >
      <DashboardContent />
    </AdminLayout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/admin/dashboard"
          element={<AdminDashboard />}
        />

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    </BrowserRouter>
  )
}

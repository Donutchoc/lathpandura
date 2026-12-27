import { useCallback, useEffect, useState } from 'react'
import {
  ShieldCheck, ShieldPlus, Search, RefreshCw, Pencil, Trash2,
  X, LoaderCircle, KeyRound, Layers
} from 'lucide-react'

const API_URL = 'http://localhost:3000'

async function apiRequest(endpoint, options = {}) {
  const token = sessionStorage.getItem('idms_access_token')
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers
    }
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message || 'Something went wrong.')
  }
  return data
}

const inputStyle = 'w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
const primaryStyle = 'flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60'
const secondaryStyle = 'rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60'

function Modal({ title, description, onClose, children }) {
  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label={title}
        className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h3 className="text-xl font-bold text-slate-900">{title}</h3>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export default function RoleManagement() {
  const [roles, setRoles] = useState([])
  const [permissions, setPermissions] = useState([])
  const [assigned, setAssigned] = useState({})
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busyPermission, setBusyPermission] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [modal, setModal] = useState(null)
  const [roleName, setRoleName] = useState('')
  const [permissionSearch, setPermissionSearch] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [roleData, permissionData] = await Promise.all([
        apiRequest('/roles'),
        apiRequest('/permissions')
      ])
      const roleList = Array.isArray(roleData) ? roleData : roleData.roles || []
      const permissionList = Array.isArray(permissionData)
        ? permissionData : permissionData.permissions || []

      const results = await Promise.allSettled(
        roleList.map(role => apiRequest(`/roles/${role.role_id}/permissions`))
      )
      const map = {}
      const failed = []
      results.forEach((result, index) => {
        const id = roleList[index].role_id
        if (result.status === 'fulfilled') {
          map[id] = Array.isArray(result.value)
            ? result.value : result.value.permissions || []
        } else {
          map[id] = null
          failed.push(id)
        }
      })
      setRoles(roleList)
      setPermissions(permissionList)
      setAssigned(map)
      if (failed.length) {
        setError(`Could not load permissions for role IDs: ${failed.join(', ')}. Use Refresh to retry.`)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  const closeModal = useCallback(() => {
    setModal(null)
    setRoleName('')
    setPermissionSearch('')
  }, [])

  const openForm = role => {
    setError('')
    setSuccess('')
    setRoleName(role?.role_name || '')
    setModal({ type: 'form', role: role || null })
  }

  const handleSubmit = async event => {
    event.preventDefault()
    if (!roleName.trim()) {
      setError('Role name is required.')
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const role = modal.role
      await apiRequest(role ? `/roles/${role.role_id}` : '/roles', {
        method: role ? 'PUT' : 'POST',
        body: JSON.stringify({ role_name: roleName.trim() })
      })
      closeModal()
      setSuccess(role ? 'Role updated successfully.' : 'Role created successfully.')
      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const changePermission = async permission => {
    const roleId = modal.role.role_id
    const list = assigned[roleId] || []
    const exists = list.some(item => item.permission_id === permission.permission_id)
    setBusyPermission(permission.permission_id)
    setError('')
    setSuccess('')
    try {
      await apiRequest(
        exists ? `/roles/${roleId}/permissions/${permission.permission_id}`
          : `/roles/${roleId}/permissions`,
        exists ? { method: 'DELETE' } : {
          method: 'POST',
          body: JSON.stringify({ permission_id: permission.permission_id })
        }
      )
      setAssigned(previous => ({
        ...previous,
        [roleId]: exists
          ? list.filter(item => item.permission_id !== permission.permission_id)
          : [...list, permission]
      }))
      setSuccess(exists ? 'Permission removed successfully.' : 'Permission assigned successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyPermission(null)
    }
  }

  const handleDelete = async () => {
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      await apiRequest(`/roles/${modal.role.role_id}`, { method: 'DELETE' })
      closeModal()
      setSuccess('Role deleted successfully.')
      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const filteredRoles = roles.filter(role =>
    `${role.role_id} ${role.role_name}`.toLowerCase().includes(search.trim().toLowerCase())
  )
  const filteredPermissions = permissions.filter(permission =>
    `${permission.permission_name} ${permission.description || ''}`
      .toLowerCase().includes(permissionSearch.trim().toLowerCase())
  )
  const assignedCount = Object.values(assigned).reduce(
    (sum, list) => sum + (list?.length || 0), 0
  )
  const incomplete = Object.values(assigned).some(list => list === null)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Role Management</h2>
          <p className="mt-1 text-sm text-slate-500">Manage system roles and permission assignments.</p>
        </div>
        <button onClick={() => openForm(null)} className={primaryStyle}>
          <ShieldPlus size={18} /> Add New Role
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError('')}><X size={17} /></button>
        </div>
      )}
      {success && (
        <div role="status" className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          <span>{success}</span>
          <button aria-label="Dismiss message" onClick={() => setSuccess('')}><X size={17} /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Total Roles', value: roles.length, Icon: ShieldCheck, color: 'text-blue-600' },
          { label: 'Total Permissions', value: permissions.length, Icon: KeyRound, color: 'text-green-600' },
          { label: 'Assigned Permissions', value: incomplete ? `${assignedCount}+` : assignedCount, Icon: Layers, color: 'text-indigo-600' }
        ].map(({ label, value, Icon, color }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">{label}</p>
              <Icon className={color} size={22} />
            </div>
            <h3 className="mt-3 text-3xl font-bold text-slate-900">{value}</h3>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <Search size={17} className="text-slate-400" />
            <input aria-label="Search roles" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search roles..." className="w-full bg-transparent text-sm outline-none" />
          </div>
          <button onClick={loadData} disabled={loading} title="Refresh roles" aria-label="Refresh roles"
            className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-60">
            <RefreshCw size={17} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Assigned Permissions</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="3" className="py-12 text-center">
                  <LoaderCircle className="mx-auto animate-spin text-blue-600" size={28} />
                  <p className="mt-2 text-slate-500">Loading roles...</p>
                </td></tr>
              ) : filteredRoles.length === 0 ? (
                <tr><td colSpan="3" className="py-12 text-center text-slate-500">No roles found.</td></tr>
              ) : filteredRoles.map(role => (
                <tr key={role.role_id} className="transition hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                        <ShieldCheck size={20} />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">{role.role_name}</p>
                        <p className="text-xs text-slate-400">ID: {role.role_id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex max-w-[400px] flex-wrap gap-1.5">
                      {assigned[role.role_id] === null ? (
                        <span className="text-xs text-red-600">Could not load permissions</span>
                      ) : (assigned[role.role_id] || []).length ? (
                        assigned[role.role_id].map(permission => (
                          <span key={permission.permission_id}
                            className="rounded-lg bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700">
                            {permission.permission_name}
                          </span>
                        ))
                      ) : <span className="text-xs text-slate-400">No permissions assigned</span>}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button onClick={() => openForm(role)} title="Edit role" aria-label={`Edit ${role.role_name}`}
                        className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => { setError(''); setSuccess(''); setModal({ type: 'permissions', role }) }}
                        disabled={assigned[role.role_id] == null} title="Manage permissions"
                        aria-label={`Manage permissions for ${role.role_name}`}
                        className="rounded-lg bg-indigo-50 p-2 text-indigo-600 hover:bg-indigo-100 disabled:opacity-40">
                        <KeyRound size={16} />
                      </button>
                      <button onClick={() => { setError(''); setSuccess(''); setModal({ type: 'delete', role }) }}
                        title="Delete role" aria-label={`Delete ${role.role_name}`}
                        className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
          Showing {filteredRoles.length} of {roles.length} roles
        </div>
      </div>

      {modal?.type === 'form' && (
        <Modal title={modal.role ? 'Edit Role' : 'Create New Role'}
          description="Enter the system role name." onClose={closeModal}>
          <form onSubmit={handleSubmit} className="space-y-4 p-5">
            <div>
              <label htmlFor="role-name" className="mb-1.5 block text-sm font-medium text-slate-700">Role Name *</label>
              <input id="role-name" value={roleName} onChange={e => setRoleName(e.target.value)}
                required placeholder="e.g. INVENTORY_MANAGER" className={inputStyle} />
              <p className="mt-2 text-xs text-slate-500">Use your system naming convention, e.g. UPPERCASE_WITH_UNDERSCORES.</p>
            </div>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button type="button" onClick={closeModal} disabled={saving} className={secondaryStyle}>Cancel</button>
              <button type="submit" disabled={saving} className={primaryStyle}>
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {saving ? 'Saving...' : modal.role ? 'Save Changes' : 'Create Role'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modal?.type === 'permissions' && (
        <Modal title="Manage Permissions" description={modal.role.role_name} onClose={closeModal}>
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
              <Search size={17} className="text-slate-400" />
              <input aria-label="Search permissions" value={permissionSearch}
                onChange={e => setPermissionSearch(e.target.value)}
                placeholder="Search permissions..." className="w-full text-sm outline-none" />
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {filteredPermissions.length === 0 && <p className="py-4 text-center text-sm text-slate-500">No permissions found.</p>}
              {filteredPermissions.map(permission => {
                const checked = (assigned[modal.role.role_id] || [])
                  .some(item => item.permission_id === permission.permission_id)
                return (
                  <label key={permission.permission_id}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                    <input type="checkbox" checked={checked} disabled={busyPermission !== null}
                      onChange={() => changePermission(permission)}
                      className="h-4 w-4 accent-blue-600" />
                    <span className="flex-1">
                      <span className="block text-sm font-medium text-slate-800">{permission.permission_name}</span>
                      {permission.description && <span className="block text-xs text-slate-500">{permission.description}</span>}
                    </span>
                    {busyPermission === permission.permission_id && <LoaderCircle size={16} className="animate-spin text-blue-600" />}
                  </label>
                )
              })}
            </div>
            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button onClick={closeModal} disabled={busyPermission !== null} className={secondaryStyle}>Done</button>
            </div>
          </div>
        </Modal>
      )}

      {modal?.type === 'delete' && (
        <Modal title="Delete Role" description="Confirm this action before continuing." onClose={closeModal}>
          <div className="space-y-4 p-5">
            <p className="text-sm text-slate-700">Are you sure you want to delete <strong>{modal.role.role_name}</strong>?</p>
            <p className="rounded-xl bg-red-50 p-3 text-xs text-red-700">This action cannot be undone. The backend may reject deletion if the role is still in use.</p>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button onClick={closeModal} disabled={saving} className={secondaryStyle}>Cancel</button>
              <button onClick={handleDelete} disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                {saving && <LoaderCircle size={16} className="animate-spin" />}
                {saving ? 'Deleting...' : 'Delete Role'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

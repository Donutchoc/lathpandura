import { useEffect, useState, useCallback } from 'react'
import {
  KeyRound,
  ShieldCheck,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  LoaderCircle
} from 'lucide-react'

const API_URL = 'http://localhost:3000'

const emptyForm = {
  permission_name: '',
  description: ''
}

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
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Something went wrong.'
    )
  }

  return data
}

export default function PermissionManagement() {
  const [permissions, setPermissions] = useState([])
  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingPermission, setEditingPermission] = useState(null)
  const [form, setForm] = useState(emptyForm)

  // ================= LOAD PERMISSIONS =================

  const loadPermissions = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const data = await apiRequest('/permissions')

      if (!Array.isArray(data)) {
        throw new Error('Invalid permissions response.')
      }

      setPermissions(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPermissions()
  }, [loadPermissions])

  // ================= FORM HANDLING =================

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  const openAddForm = () => {
    setEditingPermission(null)
    setForm(emptyForm)
    setShowForm(true)
    setError('')
    setSuccess('')
  }

  const openEditForm = (permission) => {
    setEditingPermission(permission)

    setForm({
      permission_name: permission.permission_name || '',
      description: permission.description || ''
    })

    setShowForm(true)
    setError('')
    setSuccess('')
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingPermission(null)
    setForm(emptyForm)
  }

  // ================= CREATE / UPDATE =================

  const handleSubmit = async (e) => {
    e.preventDefault()

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      if (!form.permission_name.trim()) {
        throw new Error('Permission name is required.')
      }

      const permissionData = {
        permission_name: form.permission_name.trim(),
        description: form.description.trim()
      }

      if (editingPermission) {
        await apiRequest(
          `/permissions/${editingPermission.permission_id}`,
          {
            method: 'PUT',
            body: JSON.stringify(permissionData)
          }
        )

        setSuccess('Permission updated successfully.')
      } else {
        await apiRequest('/permissions', {
          method: 'POST',
          body: JSON.stringify(permissionData)
        })

        setSuccess('Permission created successfully.')
      }

      closeForm()
      await loadPermissions()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // ================= DELETE PERMISSION =================

  const deletePermission = async (permission) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${permission.permission_name}? This may affect assigned roles.`
    )

    if (!confirmed) return

    setDeleting(true)
    setError('')
    setSuccess('')

    try {
      await apiRequest(
        `/permissions/${permission.permission_id}`,
        {
          method: 'DELETE'
        }
      )

      setSuccess('Permission deleted successfully.')
      await loadPermissions()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  // ================= SEARCH =================

  const filteredPermissions = permissions.filter(permission => {
    const searchText = search.trim().toLowerCase()

    return (
      permission.permission_name?.toLowerCase().includes(searchText) ||
      permission.description?.toLowerCase().includes(searchText) ||
      String(permission.permission_id).includes(searchText)
    )
  })

  const describedCount = permissions.filter(
    permission => permission.description?.trim()
  ).length

  // ================= UI =================

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Permission Management
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Create, update and manage system permissions.
          </p>
        </div>

        <button
          onClick={openAddForm}
          disabled={saving || deleting}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-50"
        >
          <Plus size={18} />
          Add New Permission
        </button>

      </div>

      {/* ERROR MESSAGE */}
      {error && !showForm && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">

          <span>{error}</span>

          <button onClick={() => setError('')}>
            <X size={17} />
          </button>

        </div>
      )}

      {/* SUCCESS MESSAGE */}
      {success && (
        <div className="flex items-center justify-between rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">

          <span>{success}</span>

          <button onClick={() => setSuccess('')}>
            <X size={17} />
          </button>

        </div>
      )}

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Total Permissions
            </p>

            <KeyRound className="text-blue-600" size={22} />
          </div>

          <h3 className="mt-3 text-3xl font-bold text-slate-900">
            {loading || error ? '—' : permissions.length}
          </h3>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              With Description
            </p>

            <ShieldCheck className="text-green-600" size={22} />
          </div>

          <h3 className="mt-3 text-3xl font-bold text-slate-900">
            {loading || error ? '—' : describedCount}
          </h3>

        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Search Results
            </p>

            <Search className="text-indigo-600" size={22} />
          </div>

          <h3 className="mt-3 text-3xl font-bold text-slate-900">
            {loading || error ? '—' : filteredPermissions.length}
          </h3>

        </div>

      </div>

      {/* PERMISSION TABLE */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        {/* SEARCH AND REFRESH */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">

          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">

            <Search size={17} className="text-slate-400" />

            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search permissions..."
              className="w-full bg-transparent text-sm outline-none"
            />

          </div>

          <button
            onClick={loadPermissions}
            disabled={loading || deleting}
            title="Refresh permissions"
            className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

        </div>

        {/* TABLE */}
        <div className="overflow-x-auto">

          <table className="w-full min-w-[650px] text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">

              <tr>
                <th className="px-5 py-4">Permission ID</th>
                <th className="px-5 py-4">Permission Name</th>
                <th className="px-5 py-4">Description</th>
                <th className="px-5 py-4">Actions</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (

                <tr>
                  <td colSpan="4" className="py-12 text-center">

                    <LoaderCircle
                      className="mx-auto animate-spin text-blue-600"
                      size={28}
                    />

                    <p className="mt-2 text-slate-500">
                      Loading permissions...
                    </p>

                  </td>
                </tr>

              ) : filteredPermissions.length === 0 ? (

                <tr>
                  <td
                    colSpan="4"
                    className="py-12 text-center text-slate-500"
                  >
                    {error
                      ? 'Unable to display permissions.'
                      : 'No permissions found.'}
                  </td>
                </tr>

              ) : (

                filteredPermissions.map(permission => (

                  <tr
                    key={permission.permission_id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* ID */}
                    <td className="px-5 py-4">

                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                        #{permission.permission_id}
                      </span>

                    </td>

                    {/* PERMISSION NAME */}
                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                          <KeyRound size={18} />
                        </div>

                        <span className="font-semibold text-slate-800">
                          {permission.permission_name}
                        </span>

                      </div>

                    </td>

                    {/* DESCRIPTION */}
                    <td className="max-w-[350px] px-5 py-4 text-slate-600">

                      {permission.description || (
                        <span className="text-xs italic text-slate-400">
                          No description
                        </span>
                      )}

                    </td>

                    {/* ACTIONS */}
                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        <button
                          onClick={() => openEditForm(permission)}
                          disabled={saving || deleting}
                          title="Edit permission"
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100 disabled:opacity-50"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => deletePermission(permission)}
                          disabled={saving || deleting}
                          title="Delete permission"
                          className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        {/* TABLE FOOTER */}
        <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">

          Showing {filteredPermissions.length} of {permissions.length} permissions

        </div>

      </div>

      {/* ADD / EDIT PERMISSION MODAL */}
      {showForm && (

        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">

          <div className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}
            <div className="flex items-center justify-between border-b border-slate-100 p-5">

              <div>

                <h3 className="text-xl font-bold text-slate-900">
                  {editingPermission
                    ? 'Edit Permission'
                    : 'Create New Permission'}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {editingPermission
                    ? 'Update permission information.'
                    : 'Enter details to create a new permission.'}
                </p>

              </div>

              <button
                onClick={closeForm}
                disabled={saving}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>

            </div>

            {/* FORM */}
            <form
              onSubmit={handleSubmit}
              className="space-y-4 p-5"
            >

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {/* PERMISSION NAME */}
              <div>

                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Permission Name *
                </label>

                <input
                  name="permission_name"
                  value={form.permission_name}
                  onChange={handleChange}
                  required
                  placeholder="e.g. VIEW_USERS"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

              </div>

              {/* DESCRIPTION */}
              <div>

                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description
                </label>

                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Enter permission description"
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

              </div>

              {/* INFORMATION */}
              <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">

                <ShieldCheck size={16} className="mb-1" />

                Permissions can be assigned to user roles through Role Management.

              </div>

              {/* FORM BUTTONS */}
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >

                  {saving && (
                    <LoaderCircle
                      size={16}
                      className="animate-spin"
                    />
                  )}

                  {saving
                    ? 'Saving...'
                    : editingPermission
                      ? 'Save Changes'
                      : 'Create Permission'}

                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>
  )
}
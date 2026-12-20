
import { useEffect, useState, useCallback } from 'react'
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Pencil,
  UserX,
  UserCheck,
  ShieldCheck,
  X,
  LoaderCircle
} from 'lucide-react'

const API_URL = 'http://localhost:3000'

const emptyForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  role_id: ''
}

export default function UserManagement() {
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const [selectedRoles, setSelectedRoles] = useState({})
  const [roleSelections, setRoleSelections] = useState({})

  const token = sessionStorage.getItem('idms_access_token')

  // ================= API HELPER =================

  const apiRequest = async (endpoint, options = {}) => {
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
      const message = Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Something went wrong.'

      throw new Error(message)
    }

    return data
  }

  // ================= LOAD USERS AND ROLES =================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [usersData, rolesData] = await Promise.all([
        apiRequest('/users'),
        apiRequest('/roles')
      ])

      const userList = Array.isArray(usersData)
        ? usersData
        : usersData.users || []

      const roleList = Array.isArray(rolesData)
        ? rolesData
        : rolesData.roles || []

      setRoles(roleList)

      // Load assigned roles for each user
      const roleResults = await Promise.all(
        userList.map(async user => {
          try {
            const result = await apiRequest(
              `/users/${user.user_id}/roles`
            )

            return {
              userId: user.user_id,
              roles: Array.isArray(result) ? result : []
            }
          } catch {
            return {
              userId: user.user_id,
              roles: []
            }
          }
        })
      )

      const roleMap = {}

      roleResults.forEach(item => {
        roleMap[item.userId] = item.roles
      })

      setUsers(userList)
      setSelectedRoles(roleMap)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    loadData()
  }, [loadData])

  // ================= FORM HANDLING =================

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  const openAddForm = () => {
    setEditingUser(null)
    setForm(emptyForm)
    setShowForm(true)
    setError('')
    setSuccess('')
  }

  const openEditForm = (user) => {
    setEditingUser(user)

    setForm({
      full_name: user.full_name || '',
      email: user.email || '',
      password: '',
      phone: user.phone || '',
      role_id: ''
    })

    setShowForm(true)
    setError('')
    setSuccess('')
  }

  const closeForm = () => {
    setShowForm(false)
    setEditingUser(null)
    setForm(emptyForm)
  }

  // ================= CREATE / UPDATE USER =================

  const handleSubmit = async (e) => {
    e.preventDefault()

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      if (editingUser) {
        const updateData = {
          full_name: form.full_name,
          email: form.email,
          phone: form.phone
        }

        await apiRequest(`/users/${editingUser.user_id}`, {
          method: 'PUT',
          body: JSON.stringify(updateData)
        })

        setSuccess('User updated successfully.')
      } else {
        if (!form.password || form.password.length < 8) {
          throw new Error('Password must contain at least 8 characters.')
        }

        if (!form.role_id) {
          throw new Error('Please select a role.')
        }

        const createData = {
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          role_id: Number(form.role_id)
        }

        await apiRequest('/users', {
          method: 'POST',
          body: JSON.stringify(createData)
        })

        setSuccess('User account created successfully.')
      }

      closeForm()
      await loadData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // ================= ACTIVATE / DEACTIVATE =================

  const toggleStatus = async (user) => {
    const isActive = user.status === 'ACTIVE'

    const confirmed = window.confirm(
      isActive
        ? `Deactivate ${user.full_name}?`
        : `Reactivate ${user.full_name}?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await apiRequest(
        `/users/${user.user_id}/${isActive ? 'deactivate' : 'reactivate'}`,
        { method: 'PATCH' }
      )

      setSuccess(
        isActive
          ? 'User deactivated successfully.'
          : 'User reactivated successfully.'
      )

      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  // ================= ASSIGN ROLE =================

  const assignRole = async (userId) => {
    const roleId = roleSelections[userId]

    if (!roleId) {
      setError('Please select a role first.')
      return
    }

    setError('')
    setSuccess('')

    try {
      await apiRequest(`/users/${userId}/roles`, {
        method: 'POST',
        body: JSON.stringify({
          role_id: Number(roleId)
        })
      })

      setSuccess('Role assigned successfully.')

      setRoleSelections(previous => ({
        ...previous,
        [userId]: ''
      }))

      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  // ================= REMOVE ROLE =================

  const removeRole = async (userId, roleId) => {
    const confirmed = window.confirm(
      'Are you sure you want to remove this role?'
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await apiRequest(`/users/${userId}/roles/${roleId}`, {
        method: 'DELETE'
      })

      setSuccess('Role removed successfully.')
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  // ================= SEARCH AND FILTER =================

  const filteredUsers = users.filter(user => {
    const searchText = search.toLowerCase()

    const matchesSearch =
      user.full_name?.toLowerCase().includes(searchText) ||
      user.email?.toLowerCase().includes(searchText) ||
      String(user.user_id).includes(searchText)

    const matchesStatus =
      statusFilter === 'ALL' || user.status === statusFilter

    return matchesSearch && matchesStatus
  })

  const activeCount = users.filter(
    user => user.status === 'ACTIVE'
  ).length

  const inactiveCount = users.filter(
    user => user.status === 'INACTIVE'
  ).length

  // ================= UI =================

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            User Management
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Manage system users, accounts and role assignments.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700"
        >
          <UserPlus size={18} />
          Add New User
        </button>
      </div>

      {/* ALERTS */}
      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => setError('')}>
            <X size={17} />
          </button>
        </div>
      )}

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
            <p className="text-sm text-slate-500">Total Users</p>
            <Users className="text-blue-600" size={22} />
          </div>

          <h3 className="mt-3 text-3xl font-bold text-slate-900">
            {users.length}
          </h3>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Active Users</p>
            <UserCheck className="text-green-600" size={22} />
          </div>

          <h3 className="mt-3 text-3xl font-bold text-slate-900">
            {activeCount}
          </h3>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Inactive Users</p>
            <UserX className="text-orange-500" size={22} />
          </div>

          <h3 className="mt-3 text-3xl font-bold text-slate-900">
            {inactiveCount}
          </h3>
        </div>

      </div>

      {/* USER TABLE */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        {/* SEARCH AND FILTER */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">

          <div className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <Search size={17} className="text-slate-400" />

            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search users..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </select>

            <button
              onClick={loadData}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100"
              title="Refresh users"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {/* TABLE */}
        <div className="overflow-x-auto">

          <table className="w-full min-w-[850px] text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-4">User</th>
                <th className="px-5 py-4">Contact</th>
                <th className="px-5 py-4">Assigned Roles</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center">
                    <LoaderCircle
                      className="mx-auto animate-spin text-blue-600"
                      size={28}
                    />
                    <p className="mt-2 text-slate-500">
                      Loading users...
                    </p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan="5"
                    className="py-12 text-center text-slate-500"
                  >
                    No users found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(user => (
                  <tr
                    key={user.user_id}
                    className="transition hover:bg-slate-50"
                  >

                    {/* USER */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 font-bold text-blue-700">
                          {user.full_name?.charAt(0)?.toUpperCase()}
                        </div>

                        <div>
                          <p className="font-semibold text-slate-800">
                            {user.full_name}
                          </p>

                          <p className="text-xs text-slate-400">
                            ID: {user.user_id}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* CONTACT */}
                    <td className="px-5 py-4">
                      <p className="text-slate-700">
                        {user.email}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {user.phone || 'No phone number'}
                      </p>
                    </td>

                    {/* ROLES */}
                    <td className="px-5 py-4">
                      <div className="flex max-w-[260px] flex-wrap gap-1.5">

                        {(selectedRoles[user.user_id] || []).map(role => (
                          <span
                            key={role.role_id}
                            className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700"
                          >
                            {role.role_name}

                            <button
                              onClick={() => removeRole(
                                user.user_id,
                                role.role_id
                              )}
                              title="Remove role"
                              className="ml-1 text-indigo-400 hover:text-red-600"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}

                        {(!selectedRoles[user.user_id] ||
                          selectedRoles[user.user_id].length === 0) && (
                          <span className="text-xs text-slate-400">
                            No roles assigned
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex gap-1">
                        <select
                          value={roleSelections[user.user_id] || ''}
                          onChange={e => setRoleSelections(previous => ({
                            ...previous,
                            [user.user_id]: e.target.value
                          }))}
                          className="max-w-[145px] rounded-lg border border-slate-200 px-2 py-1 text-xs outline-none"
                        >
                          <option value="">Select role</option>

                          {roles
                            .filter(role =>
                              !(selectedRoles[user.user_id] || [])
                                .some(item => item.role_id === role.role_id)
                            )
                            .map(role => (
                              <option
                                key={role.role_id}
                                value={role.role_id}
                              >
                                {role.role_name}
                              </option>
                            ))}
                        </select>

                        <button
                          onClick={() => assignRole(user.user_id)}
                          className="rounded-lg bg-indigo-600 px-2 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                        >
                          Assign
                        </button>
                      </div>
                    </td>

                    {/* STATUS */}
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          user.status === 'ACTIVE'
                            ? 'bg-green-100 text-green-700'
                            : user.status === 'INACTIVE'
                              ? 'bg-orange-100 text-orange-700'
                              : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>

                    {/* ACTIONS */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">

                        <button
                          onClick={() => openEditForm(user)}
                          title="Edit user"
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 hover:bg-blue-100"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => toggleStatus(user)}
                          title={
                            user.status === 'ACTIVE'
                              ? 'Deactivate user'
                              : 'Reactivate user'
                          }
                          className={`rounded-lg p-2 ${
                            user.status === 'ACTIVE'
                              ? 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                              : 'bg-green-50 text-green-600 hover:bg-green-100'
                          }`}
                        >
                          {user.status === 'ACTIVE'
                            ? <UserX size={16} />
                            : <UserCheck size={16} />
                          }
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
          Showing {filteredUsers.length} of {users.length} users
        </div>
      </div>

      {/* ADD / EDIT USER MODAL */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">

          <div className="my-auto w-full max-w-lg rounded-2xl bg-white shadow-2xl">

            {/* MODAL HEADER */}
            <div className="flex items-center justify-between border-b border-slate-100 p-5">

              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  {editingUser ? 'Edit User' : 'Create New User'}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {editingUser
                    ? 'Update user account information.'
                    : 'Enter the details to create a new account.'}
                </p>
              </div>

              <button
                onClick={closeForm}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            {/* FORM */}
            <form onSubmit={handleSubmit} className="space-y-4 p-5">

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Full Name *
                </label>

                <input
                  name="full_name"
                  value={form.full_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter full name"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Email Address *
                </label>

                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  placeholder="Enter email address"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {!editingUser && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Initial Password *
                  </label>

                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    required
                    minLength={8}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Phone Number
                </label>

                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="Enter phone number"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {!editingUser && (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Assign Role *
                  </label>

                  <select
                    name="role_id"
                    value={form.role_id}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">Select a role</option>

                    {roles.map(role => (
                      <option
                        key={role.role_id}
                        value={role.role_id}
                      >
                        {role.role_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!editingUser && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
                  <ShieldCheck size={16} className="mb-1" />
                  The password will be securely hashed before being stored.
                  Share the initial login credentials with the user securely.
                </div>
              )}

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
                    <LoaderCircle size={16} className="animate-spin" />
                  )}

                  {saving
                    ? 'Saving...'
                    : editingUser
                      ? 'Save Changes'
                      : 'Create User'}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

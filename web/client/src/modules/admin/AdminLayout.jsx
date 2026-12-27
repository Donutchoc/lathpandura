
import { useState } from 'react'
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  KeyRound,
  Activity,
  BarChart3,
  Database,
  Settings,
  Bell,
  LogOut,
  ArrowLeft,
  Search,
  ChevronsLeft,
  ChevronsRight,
  CalendarDays
} from 'lucide-react'

import logo from '../../assets/logo.png'
import ActivityLogs from './ActivityLogs'
import UserManagement from './UserManagement'
import RoleManagement from './RoleManagement'
import PermissionManagement from './PermissionManagement'

/* ================= SIDEBAR MENU ================= */

const groups = [
  {
    title: 'WORKSPACE',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard
      },
      {
        id: 'users',
        label: 'User Management',
        icon: Users
      },
      {
        id: 'roles',
        label: 'Role Management',
        icon: ShieldCheck
      },
      {
        id: 'permissions',
        label: 'Permission Management',
        icon: KeyRound
      },
      {
        id: 'audit-logs',
        label: 'Audit Logs',
        icon: Activity
      },
      {
        id: 'reports',
        label: 'System Reports',
        icon: BarChart3
      }
    ]
  },
  {
    title: 'SYSTEM',
    items: [
      {
        id: 'backup',
        label: 'Database Backup',
        icon: Database
      },
      {
        id: 'settings',
        label: 'System Settings',
        icon: Settings
      }
    ]
  }
]

const allItems = groups.flatMap(group => group.items)

/* ================= ADMIN LAYOUT ================= */

export default function AdminLayout({ user, onLogout, children }) {
  const [collapsed, setCollapsed] = useState(false)
  const [lang, setLang] = useState('en')
  const [activeTab, setActiveTab] = useState('dashboard')

  const currentPage =
    allItems.find(item => item.id === activeTab)?.label ?? 'Dashboard'

  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })

  const initials = (user?.full_name || 'Admin')
    .split(' ')
    .map(word => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="flex h-screen gap-3 bg-gradient-to-br from-slate-200 via-slate-100 to-blue-100 p-3 text-slate-800">

      {/* SIDEBAR */}
      <aside
        className={`relative flex shrink-0 flex-col overflow-hidden rounded-3xl bg-[#0b1226] text-slate-300 shadow-2xl transition-all duration-300 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-blue-600/30 blur-3xl" />

        <div className="pointer-events-none absolute -bottom-20 -right-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />

        {/* LOGO */}
        <div
          className={`relative flex items-center gap-3 px-4 pb-5 pt-5 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5 shadow-lg ring-2 ring-white/20">
            <img
              src={logo}
              alt="Lathpandura Logo"
              className="h-full w-full object-contain"
            />
          </div>

          {!collapsed && (
            <div className="leading-tight">
              <h2 className="text-[15px] font-bold tracking-wide text-white">
                Lathpandura
              </h2>

              <p className="text-[10px] uppercase tracking-wider text-blue-300/80">
                Administration
              </p>
            </div>
          )}
        </div>

        {/* NAVIGATION */}
        <nav className="relative flex-1 space-y-4 overflow-y-auto px-3 pb-3 pt-1 [scrollbar-width:none]">
          {groups.map(group => (
            <div key={group.title}>
              {!collapsed ? (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  {group.title}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-white/10" />
              )}

              <div className="space-y-1">
                {group.items.map(({ id, label, icon: Icon }) => {
                  const isActive = activeTab === id

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      title={collapsed ? label : undefined}
                      className={`group flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-sm transition-all ${
                        collapsed ? 'justify-center' : ''
                      } ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-500 font-medium text-white shadow-lg shadow-blue-600/30'
                          : 'text-slate-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isActive
                            ? 'bg-white/20'
                            : 'bg-white/5 group-hover:bg-white/10'
                        }`}
                      >
                        <Icon size={17} />
                      </span>

                      {!collapsed && (
                        <span className="truncate">{label}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* USER PROFILE */}
        <div className="relative space-y-2 border-t border-white/10 p-3">
          <div
            className={`flex items-center gap-3 rounded-2xl bg-white/5 p-2 ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-sm font-bold text-white">
              {initials}
            </div>

            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-white">
                  {user?.full_name || 'Administrator'}
                </p>

                <p className="text-[11px] text-slate-400">
                  System Admin
                </p>
              </div>
            )}
          </div>

          {/* COLLAPSE BUTTON */}
          <button
            type="button"
            onClick={() => setCollapsed(value => !value)}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs text-slate-500 hover:bg-white/5 hover:text-white"
          >
            {collapsed ? (
              <ChevronsRight size={16} />
            ) : (
              <>
                <ChevronsLeft size={16} />
                Collapse
              </>
            )}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex min-w-0 flex-1 flex-col gap-3">

        {/* TOP NAVBAR */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/60 bg-white/70 px-5 py-3 shadow-lg shadow-slate-300/40 backdrop-blur-xl">

          <div className="flex min-w-0 items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <ArrowLeft size={16} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span>Lathpandura Distribution</span>
                <span>/</span>

                <span className="font-medium text-blue-600">
                  {currentPage}
                </span>
              </div>

              <h1 className="truncate text-xl font-bold text-slate-900">
                {currentPage}
              </h1>
            </div>
          </div>

          {/* SEARCH */}
          <div className="hidden max-w-sm flex-1 items-center gap-2 rounded-2xl bg-slate-100/80 px-3 py-2 ring-1 ring-slate-200 focus-within:bg-white focus-within:ring-blue-400 lg:flex">
            <Search size={15} className="text-slate-400" />

            <input
              placeholder="Search..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>

          {/* RIGHT SECTION */}
          <div className="flex shrink-0 items-center gap-2.5">

            {/* DATE */}
            <div className="hidden items-center gap-1.5 rounded-xl bg-slate-100/80 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-200 2xl:flex">
              <CalendarDays size={14} />
              {today}
            </div>

            {/* LANGUAGE */}
            <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-medium ring-1 ring-slate-200">
              {['si', 'en'].map(language => (
                <button
                  key={language}
                  type="button"
                  onClick={() => setLang(language)}
                  className={`rounded-[10px] px-2.5 py-1 transition ${
                    lang === language
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {language === 'si' ? 'සිං' : 'EN'}
                </button>
              ))}
            </div>

            {/* NOTIFICATIONS */}
            <button
              type="button"
              onClick={() => setActiveTab('audit-logs')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 ring-1 ring-slate-200 hover:bg-white"
            >
              <Bell size={16} />
            </button>

            {/* LOGOUT */}
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-slate-700 px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:from-rose-600 hover:to-rose-500"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </header>

        
{/* PAGE CONTENT */}
<main className="min-h-0 flex-1 overflow-y-auto rounded-3xl bg-white/50 p-5">

  {activeTab === 'dashboard' ? (
    children
  ) : activeTab === 'users' ? (
    <UserManagement />
    ) : activeTab === 'roles' ? (
  <RoleManagement />
  ) : activeTab === 'permissions' ? (
  <PermissionManagement />
  ) : activeTab === 'audit-logs' ? (
    <ActivityLogs />
  ) : (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">
        {currentPage}
      </h2>

      <p className="mt-2 text-sm text-slate-500">
        This section will be implemented according to the Admin Module requirements.
      </p>
    </div>
  )}

</main>

      </div>
    </div>
  )
}

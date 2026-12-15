import { ChevronDown, LogOut, Menu, UserRound, X } from 'lucide-react'
import { Suspense, useCallback, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import logo from '../../assets/logo.png'
import { ROLE_LABELS } from '../auth/roles'
import { DevSimulator } from '../dev/DevSimulator'
import { useAuth } from '../auth/useAuth'
import { useClickOutside } from '../hooks/useClickOutside'
import { NotificationBell } from '../notifications/NotificationBell'
import { PageLoader } from '../ui/States'
import { cn } from '../utils/cn'

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
        <img src={logo} alt="" className="h-8 w-8 object-contain" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-sm font-bold text-white">Lathpandura Agribiz</span>
        <span className="block text-xs text-blue-200/80">Distributors Pvt Ltd</span>
      </span>
    </div>
  )
}

function SideNav({ groups, onNavigate }) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 pb-6">
      {groups.map((group) => (
        <div key={group.title ?? 'top'}>
          {group.title && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-blue-200/60">{group.title}</p>}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive ? 'bg-white/15 text-white' : 'text-blue-100/80 hover:bg-white/10 hover:text-white',
                    )
                  }
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function UserMenu({ profileHref }) {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close, open)
  const initials = user.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-2.5 rounded-lg py-1.5 pl-1.5 pr-2 hover:bg-slate-100">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-white">{initials}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-slate-900">{user.fullName}</span>
          <span className="block text-xs text-slate-500">{ROLE_LABELS[user.role]}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          <div className="border-b border-slate-100 px-4 py-3 sm:hidden">
            <p className="text-sm font-medium text-slate-900">{user.fullName}</p>
            <p className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</p>
          </div>
          {profileHref && (
            <Link role="menuitem" to={profileHref} onClick={close} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
              <UserRound className="h-4 w-4" aria-hidden="true" />
              My profile
            </Link>
          )}
          <button role="menuitem" type="button" onClick={logout} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-red-700 hover:bg-red-50">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * The frame every signed-in page lives in: sidebar, top bar, content.
 * Each module passes its own navigation, so all modules look the same.
 *
 *   nav: [{ title, items: [{ to, label, icon }] }]
 */
export function AppShell({ moduleName, nav, profileHref, notificationsHref, resolveNotificationLink }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-lg">
        Skip to content
      </a>

      {/* Sidebar - always visible on large screens */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-gradient-to-b from-brand-950 via-brand-900 to-brand-800 lg:flex">
        <Brand />
        <SideNav groups={nav} />
      </aside>

      {/* Sidebar - drawer on small screens */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-gradient-to-b from-brand-950 via-brand-900 to-brand-800 shadow-2xl">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close menu" className="rounded-lg p-2 text-blue-100 hover:bg-white/10">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <SideNav groups={nav} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Open menu" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden">
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <p className="text-sm font-semibold text-slate-700">{moduleName}</p>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          {notificationsHref && <NotificationBell allHref={notificationsHref} resolveLink={resolveNotificationLink} />}
          <UserMenu profileHref={profileHref} />
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* key: a new page starts with a fresh loading state */}
        <Suspense key={location.pathname} fallback={<PageLoader />}>
          <Outlet context={{ resolveNotificationLink }} />
        </Suspense>
      </main>

      {/* Shown only while the server's development simulator is switched on. */}
      <DevSimulator />
    </div>
  )
}

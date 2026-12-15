import { Bell } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useClickOutside } from '../hooks/useClickOutside'
import { Spinner } from '../ui/States'
import { NotificationItem } from './NotificationItem'
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from './api'

/** Bell with the unread count and the latest notifications. */
export function NotificationBell({ allHref, resolveLink }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close, open)

  const { data: count = 0 } = useUnreadCount()
  const latest = useNotifications({ page: 1, limit: 6 }, { enabled: open })
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()

  const openNotification = (notification) => {
    if (!notification.readAt) markRead.mutate(notification.id)
    setOpen(false)
    navigate(resolveLink?.(notification) ?? allHref)
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
        className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white ring-2 ring-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
            {count > 0 && (
              <button type="button" onClick={() => markAll.mutate()} className="text-xs font-medium text-brand-700 hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {latest.isLoading && (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            )}
            {latest.isError && <p className="px-4 py-6 text-center text-sm text-slate-500">Notifications could not be loaded.</p>}
            {latest.data?.data.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">You have no notifications yet.</p>}
            {latest.data?.data.map((n) => (
              <NotificationItem key={n.id} notification={n} onOpen={openNotification} compact />
            ))}
          </div>
          <Link to={allHref} onClick={close} className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-medium text-brand-700 hover:bg-slate-50">
            View all notifications
          </Link>
        </div>
      )}
    </div>
  )
}

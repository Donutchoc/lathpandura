import { ClipboardList, FileText, PackageCheck, RefreshCcw, Truck } from 'lucide-react'
import { cn } from '../utils/cn'
import { formatDateTime } from '../utils/format'

const ICONS = {
  sales_order: ClipboardList,
  delivery: Truck,
  invoice: FileText,
  invoice_adjustment: RefreshCcw,
}

/** One notification row, used by the bell menu and the notifications page. */
export function NotificationItem({ notification, onOpen, compact = false }) {
  const Icon = notification.type?.startsWith('warehouse') ? PackageCheck : (ICONS[notification.entityType] ?? ClipboardList)
  const unread = !notification.readAt
  return (
    <button
      type="button"
      onClick={() => onOpen(notification)}
      className={cn('flex w-full items-start gap-3 text-left transition-colors hover:bg-slate-50', compact ? 'px-4 py-3' : 'px-5 py-4', unread && 'bg-brand-50/50')}
    >
      <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', unread ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-500')}>
        <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm text-slate-900', unread ? 'font-semibold' : 'font-medium')}>{notification.title}</span>
        {notification.body && <span className={cn('mt-0.5 block text-sm text-slate-600', compact && 'truncate')}>{notification.body}</span>}
        <span className="mt-1 block text-xs text-slate-400">{formatDateTime(notification.createdAt)}</span>
      </span>
      {unread && (
        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand-500">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </button>
  )
}

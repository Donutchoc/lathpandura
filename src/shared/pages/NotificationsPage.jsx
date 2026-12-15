import { BellOff, CheckCheck } from 'lucide-react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { useUrlFilters } from '../hooks/useUrlFilters'
import { NotificationItem } from '../notifications/NotificationItem'
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadCount } from '../notifications/api'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { PageHeader } from '../ui/PageHeader'
import { Pagination } from '../ui/Pagination'
import { EmptyState, ErrorState, PageLoader } from '../ui/States'
import { Tabs } from '../ui/Tabs'

export default function NotificationsPage() {
  const { resolveNotificationLink } = useOutletContext() ?? {}
  const navigate = useNavigate()
  const [filters, setFilters] = useUrlFilters({ page: 1, show: 'all' })
  const unreadOnly = filters.show === 'unread'
  const list = useNotifications({ page: filters.page, limit: 20, unread: unreadOnly })
  const { data: unreadCount = 0 } = useUnreadCount()
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()

  const open = (notification) => {
    if (!notification.readAt) markRead.mutate(notification.id)
    const link = resolveNotificationLink?.(notification)
    if (link) navigate(link)
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Updates about warehouse progress, deliveries and invoice adjustment requests."
        actions={
          <Button variant="secondary" icon={CheckCheck} onClick={() => markAll.mutate()} loading={markAll.isPending} disabled={!unreadCount}>
            Mark all as read
          </Button>
        }
      />
      <Card>
        <Tabs
          label="Show"
          value={filters.show}
          onChange={(show) => setFilters({ show })}
          tabs={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread', count: unreadCount },
          ]}
        />
        {list.isLoading && <PageLoader label="Loading notifications" />}
        {list.isError && <ErrorState error={list.error} onRetry={list.refetch} />}
        {list.data?.data.length === 0 && (
          <EmptyState
            icon={BellOff}
            title={unreadOnly ? 'You are all caught up' : 'No notifications yet'}
            description={unreadOnly ? 'There are no unread notifications.' : 'You will be told here when Warehouse updates an order, a delivery changes, or a sales rep asks for an invoice adjustment.'}
          />
        )}
        {list.data?.data.length > 0 && (
          <ul className="divide-y divide-slate-100">
            {list.data.data.map((n) => (
              <li key={n.id}>
                <NotificationItem notification={n} onOpen={open} />
              </li>
            ))}
          </ul>
        )}
        <Pagination meta={list.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>
    </>
  )
}

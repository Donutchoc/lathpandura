import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'

const KEY = 'notifications'

/** Asks the server every 30 seconds while the tab is visible (FR-14). */
export function useUnreadCount() {
  return useQuery({
    queryKey: [KEY, 'unread-count'],
    queryFn: () => api.get('/notifications/unread-count').then((r) => r.data.count),
    refetchInterval: 30_000,
    staleTime: 10_000,
  })
}

export function useNotifications({ page = 1, limit = 20, unread = false } = {}, options = {}) {
  return useQuery({
    queryKey: [KEY, 'list', { page, limit, unread }],
    queryFn: () => api.get('/notifications', { params: { page, limit, ...(unread ? { unread: true } : {}) } }).then((r) => r.data),
    placeholderData: keepPreviousData,
    ...options,
  })
}

export function useMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  })
}

export function useMarkAllRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
  })
}

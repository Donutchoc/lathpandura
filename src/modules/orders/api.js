/**
 * All server calls of the Orders module, as React Query hooks.
 * Pages never call axios themselves: they use these hooks, so caching,
 * loading states and refreshing after a change work the same everywhere.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../shared/api/client'

/** Removes empty filters: the server rejects unknown or empty query values. */
const clean = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))
const get = (url, params) => api.get(url, { params: clean(params) }).then((r) => r.data)

const list = (key, url, filters, options) => ({
  queryKey: [key, 'list', clean(filters)],
  queryFn: () => get(url, filters),
  placeholderData: keepPreviousData,
  ...options,
})

/** After a change, refresh every list and screen the change can affect. */
function useInvalidate() {
  const queryClient = useQueryClient()
  return (...keys) => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
}

/* ----------------------------- customers (FR-02) ----------------------------- */

export const useCustomers = (filters, options) => useQuery(list('customers', '/customers', filters, options))

export const useCustomer = (id) =>
  useQuery({ queryKey: ['customers', 'detail', Number(id)], queryFn: () => get(`/customers/${id}`).then((d) => d.customer), enabled: Boolean(id) })

export const useCustomerLookups = () =>
  useQuery({ queryKey: ['customers', 'lookups'], queryFn: () => get('/customers/lookups'), staleTime: 10 * 60_000 })

export function useSaveCustomer(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body) => (id ? api.patch(`/customers/${id}`, body) : api.post('/customers', body)).then((r) => r.data.customer),
    onSuccess: () => invalidate('customers', 'areas', 'routes'),
  })
}

export function useSetCustomerStatus(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (isActive) => api.patch(`/customers/${id}/status`, { isActive }).then((r) => r.data.customer),
    onSuccess: () => invalidate('customers', 'areas', 'routes'),
  })
}

/* ------------------------ areas and routes (FR-03, read-only) ------------------------ */

export const useAreas = () => useQuery({ queryKey: ['areas'], queryFn: () => get('/areas').then((d) => d.data), staleTime: 60_000 })

export const useRoutes = (areaId, options) =>
  useQuery({ queryKey: ['routes', 'list', areaId ? Number(areaId) : 'all'], queryFn: () => get('/routes', { areaId }).then((d) => d.data), staleTime: 60_000, ...options })

export const useAssignments = (options) =>
  useQuery({ queryKey: ['routes', 'assignments'], queryFn: () => get('/routes/assignments').then((d) => d.data), staleTime: 60_000, ...options })

/* ----------------------------- catalogue (FR-05, read-only) ----------------------------- */

export const useProducts = (filters, options) => useQuery(list('catalog', '/catalog/products', filters, options))
export const useBrands = () => useQuery({ queryKey: ['catalog', 'brands'], queryFn: () => get('/catalog/brands').then((d) => d.data), staleTime: 10 * 60_000 })
export const useCategories = () =>
  useQuery({ queryKey: ['catalog', 'categories'], queryFn: () => get('/catalog/categories').then((d) => d.data), staleTime: 10 * 60_000 })

/* ----------------------------- sales orders (FR-04 to FR-09) ----------------------------- */

export const useOrders = (filters, options) => useQuery(list('orders', '/orders', filters, options))

export const useOrder = (id, options) =>
  useQuery({ queryKey: ['orders', 'detail', Number(id)], queryFn: () => get(`/orders/${id}`).then((d) => d.order), enabled: Boolean(id), ...options })

export const useOrderHistory = (id) =>
  useQuery({ queryKey: ['orders', 'history', Number(id)], queryFn: () => get(`/orders/${id}/history`).then((d) => d.data), enabled: Boolean(id) })

/** Server-side price, discount, VAT and stock check for an order that is not saved yet. */
export function useOrderPreview({ customerId, items }) {
  return useQuery({
    queryKey: ['orders', 'preview', customerId, items],
    queryFn: () => api.post('/orders/preview', { customerId, items }).then((r) => r.data),
    enabled: Boolean(customerId) && items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

const ORDER_KEYS = ['orders', 'catalog', 'dashboard', 'deliveries', 'audit']

export function useSaveOrder(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body) => (id ? api.put(`/orders/${id}`, body) : api.post('/orders', body)).then((r) => r.data.order),
    onSuccess: () => invalidate(...ORDER_KEYS),
  })
}

export function useConfirmOrder(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (version) => api.post(`/orders/${id}/confirm`, { version }).then((r) => r.data.order),
    onSettled: () => invalidate(...ORDER_KEYS),
  })
}

export function useCancelOrder(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (reason) => api.post(`/orders/${id}/cancel`, { reason }).then((r) => r.data.order),
    onSettled: () => invalidate(...ORDER_KEYS),
  })
}

/* ----------------------------- invoices (FR-10) ----------------------------- */

export const useInvoices = (filters, options) => useQuery(list('invoices', '/invoices', filters, options))

export const useInvoice = (id) =>
  useQuery({ queryKey: ['invoices', 'detail', Number(id)], queryFn: () => get(`/invoices/${id}`).then((d) => d.invoice), enabled: Boolean(id) })

export function useGenerateInvoice() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (orderId) => api.post(`/invoices/from-order/${orderId}`).then((r) => r.data.invoice),
    onSettled: () => invalidate('invoices', 'orders', 'dashboard', 'audit'),
  })
}

/* ----------------------------- deliveries (FR-11, FR-12) ----------------------------- */

export const useDeliveries = (filters, options) => useQuery(list('deliveries', '/deliveries', filters, options))

export const useDelivery = (id) =>
  useQuery({ queryKey: ['deliveries', 'detail', Number(id)], queryFn: () => get(`/deliveries/${id}`).then((d) => d.delivery), enabled: Boolean(id) })

export const useSchedulableOrders = (routeId) =>
  useQuery({
    queryKey: ['deliveries', 'schedulable', routeId ? Number(routeId) : 'all'],
    queryFn: () => get('/deliveries/schedulable-orders', { routeId }).then((d) => d.data),
    staleTime: 0,
  })

/** Vehicles and drivers, each marked free or busy on the date. */
export const useDeliveryResources = (date, excludeDeliveryId) =>
  useQuery({
    queryKey: ['deliveries', 'resources', date, excludeDeliveryId ?? null],
    queryFn: () => get('/deliveries/resources', { date, excludeDeliveryId }),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(date ?? ''),
    staleTime: 0,
  })

export function useScheduleDelivery() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body) => api.post('/deliveries', body).then((r) => r.data.delivery),
    onSettled: () => invalidate('deliveries', 'orders', 'dashboard', 'audit'),
  })
}

export function useRescheduleDelivery(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body) => api.patch(`/deliveries/${id}/reschedule`, body).then((r) => r.data.delivery),
    onSettled: () => invalidate('deliveries', 'orders', 'dashboard', 'audit'),
  })
}

/* ----------------------------- invoice adjustments (FR-13) ----------------------------- */

export const useAdjustments = (filters, options) => useQuery(list('adjustments', '/invoice-adjustments', filters, options))

export const useAdjustment = (id) =>
  useQuery({ queryKey: ['adjustments', 'detail', Number(id)], queryFn: () => get(`/invoice-adjustments/${id}`).then((d) => d.adjustment), enabled: Boolean(id) })

export function useDecideAdjustment(id) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ decision, reason }) =>
      (decision === 'approve'
        ? api.post(`/invoice-adjustments/${id}/approve`)
        : api.post(`/invoice-adjustments/${id}/reject`, { reason })
      ).then((r) => r.data.adjustment),
    onSettled: () => invalidate('adjustments', 'invoices', 'orders', 'dashboard', 'audit'),
  })
}

/* ----------------------------- dashboard, reports, audit (FR-15, FR-16) ----------------------------- */

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: () => get('/dashboard/summary'), refetchInterval: 60_000 })

export const REPORT_URLS = {
  sales: '/reports/sales',
  'order-status': '/reports/order-status',
  'delivery-status': '/reports/delivery-status',
}

export const useReport = (type, params, options) =>
  useQuery({ queryKey: ['reports', type, clean(params)], queryFn: () => get(REPORT_URLS[type], params), placeholderData: keepPreviousData, ...options })

export const useAuditLogs = (filters) => useQuery(list('audit', '/audit-logs', filters))

export { clean as cleanParams }

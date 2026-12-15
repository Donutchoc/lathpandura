import { Ban, CheckCircle2, ClipboardPlus, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { Button, ButtonLink } from '../../../shared/ui/Button'
import { Card, CardBody, CardHeader, Detail } from '../../../shared/ui/Card'
import { ConfirmDialog } from '../../../shared/ui/ConfirmDialog'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Pagination } from '../../../shared/ui/Pagination'
import { Alert, ErrorState, PageLoader } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { formatDateTime } from '../../../shared/utils/format'
import { useCustomer, useOrders, useSetCustomerStatus } from '../api'
import { OrdersTable } from '../components/OrdersTable'
import { OptionSelect } from '../components/Selects'
import { ActiveBadge } from '../components/StatusBadge'
import { ORDER_STATUS, optionsOf, paths } from '../constants'

export default function CustomerDetailPage() {
  const { id } = useParams()
  const toast = useToast()
  const query = useCustomer(id)
  const [filters, setFilters] = useUrlFilters({ page: 1, status: '' })
  const orders = useOrders({ customerId: id, status: filters.status, page: filters.page, limit: 10 })
  const setStatus = useSetCustomerStatus(id)
  const [confirming, setConfirming] = useState(false)

  if (query.isLoading) return <PageLoader />
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />
  const customer = query.data

  const toggle = () =>
    setStatus.mutate(!customer.isActive, {
      onSuccess: (c) => {
        setConfirming(false)
        toast.success(c.isActive ? `${c.shopName} is active again.` : `${c.shopName} was deactivated.`)
      },
    })

  return (
    <>
      <PageHeader
        title={customer.shopName}
        description={`${customer.code} · Registered ${formatDateTime(customer.createdAt)}`}
        badges={<ActiveBadge isActive={customer.isActive} />}
        back={{ to: paths.customers, label: 'Customers' }}
        actions={
          <>
            {customer.isActive && (
              <ButtonLink to={`${paths.orderNew}?customerId=${customer.id}`} icon={ClipboardPlus}>
                New order
              </ButtonLink>
            )}
            <ButtonLink variant="secondary" to={paths.customerEdit(customer.id)} icon={Pencil}>
              Edit
            </ButtonLink>
            <Button variant={customer.isActive ? 'dangerOutline' : 'secondary'} icon={customer.isActive ? Ban : CheckCircle2} onClick={() => setConfirming(true)}>
              {customer.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
      />

      {!customer.isActive && (
        <Alert tone="warning" className="mb-6" title="This customer is deactivated">
          New orders cannot be created for it. Its past orders and invoices are kept.
        </Alert>
      )}

      <Card className="mb-6">
        <CardHeader title="Customer details" />
        <CardBody>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Contact number">{customer.contactNo}</Detail>
            <Detail label="Channel">{customer.channelName}</Detail>
            <Detail label="Customer type">{customer.typeName}</Detail>
            <Detail label="Area / route">
              {customer.areaName} / {customer.routeName} ({customer.routeCode})
            </Detail>
            <Detail label="Address" className="sm:col-span-2 lg:col-span-4">{customer.address}</Detail>
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Order history"
          description="Every order placed for this customer."
          actions={
            <div className="w-44">
              <OptionSelect options={optionsOf(ORDER_STATUS)} value={filters.status} onChange={(status) => setFilters({ status })} placeholder="All statuses" aria-label="Order status" />
            </div>
          }
        />
        <OrdersTable
          query={orders}
          show={['orderNo', 'createdAt', 'items', 'netTotal', 'status', 'warehouse', 'invoice']}
          empty={{ description: filters.status ? 'No orders with this status.' : 'This customer has no orders yet.' }}
        />
        <Pagination meta={orders.data?.meta} onPageChange={(page) => setFilters({ page })} />
      </Card>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={customer.isActive ? 'Deactivate this customer?' : 'Activate this customer?'}
        message={
          customer.isActive
            ? `${customer.shopName} will not be available for new orders. Existing orders, invoices and deliveries are not changed. You can activate it again later.`
            : `${customer.shopName} will be available for new orders again.`
        }
        confirmLabel={customer.isActive ? 'Deactivate' : 'Activate'}
        tone={customer.isActive ? 'danger' : 'primary'}
        loading={setStatus.isPending}
        error={setStatus.error}
        onConfirm={toggle}
      />
    </>
  )
}

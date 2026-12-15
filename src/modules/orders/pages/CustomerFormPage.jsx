import { Save } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router-dom'
import { applyFieldErrors, errorMessage } from '../../../shared/api/errors'
import { Button, ButtonLink } from '../../../shared/ui/Button'
import { Card, CardBody } from '../../../shared/ui/Card'
import { Field, Input, Select, Textarea } from '../../../shared/ui/Field'
import { PageHeader } from '../../../shared/ui/PageHeader'
import { Alert, ErrorState, PageLoader } from '../../../shared/ui/States'
import { useToast } from '../../../shared/ui/useToast'
import { useAreas, useCustomer, useCustomerLookups, useRoutes, useSaveCustomer } from '../api'
import { paths } from '../constants'

const FIELDS = ['shopName', 'contactNo', 'address', 'channelCode', 'typeCode', 'areaId', 'routeId']
const EMPTY = { shopName: '', contactNo: '', address: '', channelCode: '', typeCode: '', areaId: '', routeId: '' }

function CustomerForm({ customer }) {
  const navigate = useNavigate()
  const toast = useToast()
  const isEdit = Boolean(customer)
  const save = useSaveCustomer(customer?.id)
  const lookups = useCustomerLookups()
  const areas = useAreas()

  const { register, handleSubmit, control, setValue, setError, formState: { errors, isDirty } } = useForm({
    defaultValues: customer
      ? { ...EMPTY, ...Object.fromEntries(FIELDS.map((f) => [f, String(customer[f] ?? '')])) }
      : EMPTY,
  })
  const areaId = useWatch({ control, name: 'areaId' })
  const routes = useRoutes(areaId, { enabled: Boolean(areaId) })

  const onSubmit = (values) => {
    const body = { ...values, areaId: Number(values.areaId), routeId: Number(values.routeId) }
    save.mutate(body, {
      onSuccess: (saved) => {
        toast.success(isEdit ? `${saved.shopName} was updated.` : `${saved.shopName} was registered as ${saved.code}.`)
        navigate(paths.customer(saved.id))
      },
      onError: (error) => applyFieldErrors(error, setError, FIELDS),
    })
  }

  const req = (message) => ({ required: message })

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 sm:grid-cols-2">
          {isEdit && (
            <Field label="Customer code" hint="Given by the system. It cannot be changed.">
              <Input value={customer.code} disabled readOnly />
            </Field>
          )}
          <Field label="Shop name" required error={errors.shopName?.message} className={isEdit ? '' : 'sm:col-span-2'}>
            <Input autoFocus={!isEdit} invalid={Boolean(errors.shopName)} {...register('shopName', { ...req('Enter the shop name'), minLength: { value: 2, message: 'Enter the shop name' }, maxLength: { value: 150, message: 'At most 150 characters' } })} />
          </Field>
          <Field label="Contact number" required error={errors.contactNo?.message}>
            <Input type="tel" inputMode="tel" placeholder="e.g. 0771234567" invalid={Boolean(errors.contactNo)} {...register('contactNo', { ...req('Enter a contact number'), pattern: { value: /^[0-9+\-\s]{7,20}$/, message: 'Enter a valid contact number' } })} />
          </Field>
          <Field label="Channel" required error={errors.channelCode?.message}>
            <Select invalid={Boolean(errors.channelCode)} disabled={lookups.isLoading} {...register('channelCode', req('Choose a channel'))}>
              <option value="">Choose...</option>
              {lookups.data?.channels.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Address" required error={errors.address?.message} className="sm:col-span-2">
            <Textarea rows={2} invalid={Boolean(errors.address)} {...register('address', { ...req('Enter the address'), minLength: { value: 5, message: 'Enter the full address' }, maxLength: { value: 300, message: 'At most 300 characters' } })} />
          </Field>
          <Field label="Customer type" required error={errors.typeCode?.message}>
            <Select invalid={Boolean(errors.typeCode)} disabled={lookups.isLoading} {...register('typeCode', req('Choose a type'))}>
              <option value="">Choose...</option>
              {lookups.data?.types.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
            </Select>
          </Field>
          <div className="hidden sm:block" />
          <Field label="Area" required error={errors.areaId?.message}>
            <Select
              invalid={Boolean(errors.areaId)}
              disabled={areas.isLoading}
              {...register('areaId', { ...req('Choose an area'), onChange: () => setValue('routeId', '') })}
            >
              <option value="">Choose...</option>
              {areas.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </Field>
          <Field label="Sales route" required error={errors.routeId?.message} hint={!areaId ? 'Choose an area first.' : undefined}>
            <Select invalid={Boolean(errors.routeId)} disabled={!areaId || routes.isLoading} {...register('routeId', req('Choose a sales route'))}>
              <option value="">{routes.isLoading ? 'Loading...' : 'Choose...'}</option>
              {routes.data?.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.code}){r.salesRepName ? ` - ${r.salesRepName}` : ''}</option>)}
            </Select>
          </Field>

          {save.isError && !Object.keys(errors).length && (
            <Alert tone="danger" className="sm:col-span-2">{errorMessage(save.error)}</Alert>
          )}
          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5 sm:col-span-2">
            <Button type="submit" icon={Save} loading={save.isPending} disabled={isEdit && !isDirty}>
              {isEdit ? 'Save changes' : 'Register customer'}
            </Button>
            <ButtonLink variant="secondary" to={isEdit ? paths.customer(customer.id) : paths.customers}>
              Cancel
            </ButtonLink>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

export default function CustomerFormPage() {
  const { id } = useParams()
  const query = useCustomer(id)

  if (id && query.isLoading) return <PageLoader />
  if (id && query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={id ? `Edit ${query.data.shopName}` : 'Register customer'}
        description={id ? 'Change the customer details. Past orders keep their original route.' : 'The customer code is created automatically.'}
        back={id ? { to: paths.customer(id), label: 'Back to customer' } : { to: paths.customers, label: 'Back to customers' }}
      />
      <CustomerForm key={id ?? 'new'} customer={id ? query.data : null} />
    </div>
  )
}

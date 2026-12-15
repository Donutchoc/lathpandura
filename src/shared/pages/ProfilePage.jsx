import { KeyRound, Save } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { api } from '../api/client'
import { applyFieldErrors, errorMessage } from '../api/errors'
import { ROLE_LABELS } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { Button } from '../ui/Button'
import { Card, CardBody, CardHeader } from '../ui/Card'
import { Field, Input } from '../ui/Field'
import { PageHeader } from '../ui/PageHeader'
import { Alert } from '../ui/States'
import { useToast } from '../ui/useToast'

function ProfileForm() {
  const { user, setSession } = useAuth()
  const toast = useToast()
  const { register, handleSubmit, setError, reset, formState: { errors, isDirty } } = useForm({
    defaultValues: { fullName: user.fullName, email: user.email, phone: user.phone ?? '' },
  })

  const save = useMutation({
    mutationFn: (values) => api.patch('/me', { ...values, phone: values.phone.trim() || null }).then((r) => r.data.user),
    onSuccess: (updated) => {
      setSession({ user: updated })
      reset({ fullName: updated.fullName, email: updated.email, phone: updated.phone ?? '' })
      toast.success('Your profile was updated.')
    },
    onError: (error) => applyFieldErrors(error, setError),
  })

  return (
    <Card>
      <CardHeader title="Profile details" description="Your name is shown on orders, invoices and the audit log." />
      <CardBody>
        <form onSubmit={handleSubmit((values) => save.mutate(values))} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Username" hint="The username cannot be changed.">
            <Input value={user.username} disabled readOnly />
          </Field>
          <Field label="Role">
            <Input value={ROLE_LABELS[user.role]} disabled readOnly />
          </Field>
          <Field label="Full name" required error={errors.fullName?.message}>
            <Input autoComplete="name" invalid={Boolean(errors.fullName)} {...register('fullName', { required: 'Enter your full name', minLength: { value: 2, message: 'Enter your full name' }, maxLength: 100 })} />
          </Field>
          <Field label="Email" required error={errors.email?.message}>
            <Input type="email" autoComplete="email" invalid={Boolean(errors.email)} {...register('email', { required: 'Enter your email address', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' } })} />
          </Field>
          <Field label="Phone" error={errors.phone?.message}>
            <Input type="tel" autoComplete="tel" invalid={Boolean(errors.phone)} {...register('phone', { pattern: { value: /^$|^[0-9+\-\s]{7,20}$/, message: 'Enter a valid phone number' } })} />
          </Field>
          {save.isError && !Object.keys(errors).length && (
            <Alert tone="danger" className="sm:col-span-2">{errorMessage(save.error)}</Alert>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" icon={Save} loading={save.isPending} disabled={!isDirty}>
              Save changes
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function PasswordForm() {
  const { setSession } = useAuth()
  const toast = useToast()
  const { register, handleSubmit, setError, reset, getValues, formState: { errors } } = useForm({
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const change = useMutation({
    mutationFn: ({ currentPassword, newPassword }) => api.post('/me/change-password', { currentPassword, newPassword }).then((r) => r.data),
    onSuccess: (session) => {
      setSession(session)
      reset()
      toast.success('Your password was changed. Other devices were signed out.')
    },
    onError: (error) => {
      if (!applyFieldErrors(error, setError)) setError('currentPassword', { type: 'server', message: errorMessage(error) })
    },
  })

  return (
    <Card>
      <CardHeader title="Change password" description="At least 8 characters, with a letter and a number." />
      <CardBody>
        <form onSubmit={handleSubmit((values) => change.mutate(values))} noValidate className="grid max-w-md gap-4">
          <Field label="Current password" required error={errors.currentPassword?.message}>
            <Input type="password" autoComplete="current-password" invalid={Boolean(errors.currentPassword)} {...register('currentPassword', { required: 'Enter your current password' })} />
          </Field>
          <Field label="New password" required error={errors.newPassword?.message}>
            <Input
              type="password"
              autoComplete="new-password"
              invalid={Boolean(errors.newPassword)}
              {...register('newPassword', {
                required: 'Enter a new password',
                minLength: { value: 8, message: 'Password must be at least 8 characters' },
                validate: {
                  letter: (v) => /[A-Za-z]/.test(v) || 'Password must contain a letter',
                  number: (v) => /[0-9]/.test(v) || 'Password must contain a number',
                  different: (v) => v !== getValues('currentPassword') || 'New password must be different from the current password',
                },
              })}
            />
          </Field>
          <Field label="Confirm new password" required error={errors.confirmPassword?.message}>
            <Input
              type="password"
              autoComplete="new-password"
              invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword', { required: 'Type the new password again', validate: (v) => v === getValues('newPassword') || 'The two passwords do not match' })}
            />
          </Field>
          <div>
            <Button type="submit" icon={KeyRound} loading={change.isPending}>
              Change password
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="My profile" description="Update your details and password." />
      <div className="space-y-6">
        <ProfileForm />
        <PasswordForm />
      </div>
    </>
  )
}

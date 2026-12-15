import { useState } from 'react'
import { errorMessage } from '../api/errors'
import { Button } from './Button'
import { Field, Textarea } from './Field'
import { Modal } from './Modal'
import { Alert } from './States'

// A separate component, so the typed reason is forgotten each time the dialog closes.
function ConfirmForm({ message, children, confirmLabel, tone, requireReason, reasonLabel, reasonPlaceholder, loading, error, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const reasonError = requireReason && reason.trim().length < 3 ? 'Please give a reason (at least 3 characters).' : ''

  const submit = (event) => {
    event.preventDefault()
    setTouched(true)
    if (reasonError) return
    onConfirm(requireReason ? reason.trim() : undefined)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {message && <p className="text-sm text-slate-600">{message}</p>}
      {children}
      {requireReason && (
        <Field label={reasonLabel} required error={touched ? reasonError : ''}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={reasonPlaceholder} maxLength={500} invalid={touched && Boolean(reasonError)} autoFocus />
        </Field>
      )}
      {error && <Alert tone="danger">{errorMessage(error)}</Alert>}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Go back
        </Button>
        <Button type="submit" variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  )
}

/**
 * Asks before an action that matters. With requireReason the user must type
 * a reason, which is passed to onConfirm(reason).
 */
export function ConfirmDialog({ open, onClose, title, loading, reasonLabel = 'Reason', ...form }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" busy={loading}>
      <ConfirmForm {...form} reasonLabel={reasonLabel} loading={loading} onClose={onClose} />
    </Modal>
  )
}

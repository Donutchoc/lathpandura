import { Hammer, LogOut } from 'lucide-react'
import { ROLE_LABELS } from '../auth/roles'
import { useAuth } from '../auth/useAuth'
import { usePageTitle } from '../hooks/usePageTitle'
import { Button } from '../ui/Button'

/** Placeholder for modules that other team members are still building. */
export default function ComingSoonPage({ name }) {
  const { user, logout } = useAuth()
  usePageTitle(`${name} dashboard`)
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-700">
        <Hammer className="h-7 w-7" aria-hidden="true" />
      </span>
      <h1 className="font-display text-2xl font-bold text-slate-900">{name} dashboard</h1>
      <p className="max-w-md text-sm text-slate-600">
        You are signed in as {user.fullName} ({ROLE_LABELS[user.role]}). This module is being built by another team member and will appear here.
      </p>
      <Button variant="secondary" icon={LogOut} onClick={logout}>
        Sign out
      </Button>
    </main>
  )
}

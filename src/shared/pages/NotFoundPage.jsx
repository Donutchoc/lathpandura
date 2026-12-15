import { Compass } from 'lucide-react'
import { ButtonLink } from '../ui/Button'
import { EmptyState } from '../ui/States'

export default function NotFoundPage({ homeHref = '/' }) {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The address may be wrong, or the page may have moved."
      action={<ButtonLink to={homeHref}>Go to the dashboard</ButtonLink>}
    />
  )
}

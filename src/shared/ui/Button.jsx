import { Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonClasses } from './buttonStyles'

const iconSize = (size) => (size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]')

/** variant: primary | secondary | danger | dangerOutline | ghost | link. size: sm | md | icon. */
export function Button({ variant, size, loading = false, icon: Icon, className, children, disabled, type = 'button', ...rest }) {
  return (
    <button type={type} className={buttonClasses({ variant, size, className })} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 className={`${iconSize(size)} animate-spin`} aria-hidden="true" /> : Icon && <Icon className={iconSize(size)} aria-hidden="true" />}
      {children}
    </button>
  )
}

/** A link that looks like a button. */
export function ButtonLink({ to, variant, size, icon: Icon, className, children, ...rest }) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, className })} {...rest}>
      {Icon && <Icon className={iconSize(size)} aria-hidden="true" />}
      {children}
    </Link>
  )
}

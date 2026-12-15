import { useEffect } from 'react'

/** Sets the browser tab title, e.g. "Orders | IDMS". */
export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | IDMS` : 'IDMS'
  }, [title])
}

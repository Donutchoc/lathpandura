/** Helpers that read the server's error shape: { error: { code, message, details } }. */

const serverError = (error) => error?.response?.data?.error

export const errorCode = (error) => serverError(error)?.code
export const errorDetails = (error) => serverError(error)?.details ?? []

export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const fromServer = serverError(error)?.message
  if (fromServer) return fromServer
  if (error?.code === 'ECONNABORTED') return 'The server took too long to answer. Please try again.'
  if (error && !error.response) return 'Cannot reach the server. Check that it is running and try again.'
  if (error?.response?.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  return fallback
}

/**
 * Shows the server's field errors under the matching form fields.
 * Returns true when at least one field error was shown.
 */
export function applyFieldErrors(error, setError, knownFields) {
  if (errorCode(error) !== 'VALIDATION_ERROR') return false
  let applied = false
  for (const detail of errorDetails(error)) {
    if (detail?.field && (!knownFields || knownFields.includes(detail.field))) {
      setError(detail.field, { type: 'server', message: detail.message })
      applied = true
    }
  }
  return applied
}

/** File downloads answer with a Blob, also for errors. This reads the real message. */
export async function blobErrorMessage(error) {
  const data = error?.response?.data
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())?.error?.message ?? errorMessage(error)
    } catch {
      /* not JSON - fall through */
    }
  }
  return errorMessage(error)
}

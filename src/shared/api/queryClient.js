import { QueryClient } from '@tanstack/react-query'

/** Do not repeat requests the server refused on purpose (4xx). */
const retry = (failureCount, error) => {
  const status = error?.response?.status
  if (status && status >= 400 && status < 500) return false
  return failureCount < 2
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
})

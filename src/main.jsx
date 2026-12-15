import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import { queryClient } from './shared/api/queryClient'
import { AuthProvider } from './shared/auth/AuthProvider'
import { RouteError } from './shared/ui/RouteError'
import { ToastProvider } from './shared/ui/ToastProvider'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouteError>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </RouteError>
  </StrictMode>,
)

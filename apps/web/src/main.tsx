import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { TemaProvider } from '@/context/TemaContext'
import { ToastProvider } from '@/hooks/useToast'
import App from '@/App'
import '@/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

const akar = document.getElementById('root')
if (!akar) {
  throw new Error('Elemen #root tidak ditemukan pada index.html.')
}

createRoot(akar).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <TemaProvider>
          <AuthProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthProvider>
        </TemaProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

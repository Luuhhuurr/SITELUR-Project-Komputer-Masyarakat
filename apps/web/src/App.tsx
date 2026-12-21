import { AppRoutes } from '@/routes'
import { BatasError } from '@/components/ErrorBoundary'

/**
 * Akar aplikasi. Perutean, autentikasi, dan provider handled oleh `AppRoutes`,
 * `AuthProvider`, serta `ToastProvider` yang dipasang di `main.tsx`.
 */
export default function App() {
  return (
    <BatasError>
      <AppRoutes />
    </BatasError>
  )
}

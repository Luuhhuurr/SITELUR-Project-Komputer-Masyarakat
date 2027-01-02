import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { LoginPage } from '@/pages/LoginPage'
import type { Peran } from '@/types/api'

/**
 * Halaman dimuat secara lazy agar bundel awal tetap kecil.
 * Bundle grafik (Recharts) hanya ikut saat halaman dasbor dibuka.
 */
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
)
const ProduksiPage = lazy(() =>
  import('@/pages/ProduksiPage').then((m) => ({ default: m.ProduksiPage })),
)
const PersediaanPage = lazy(() =>
  import('@/pages/PersediaanPage').then((m) => ({ default: m.PersediaanPage })),
)
const PenjualanPage = lazy(() =>
  import('@/pages/PenjualanPage').then((m) => ({ default: m.PenjualanPage })),
)
const LaporanPage = lazy(() =>
  import('@/pages/LaporanPage').then((m) => ({ default: m.LaporanPage })),
)
const AnalitikPage = lazy(() =>
  import('@/pages/AnalitikPage').then((m) => ({ default: m.AnalitikPage })),
)
const PenggunaPage = lazy(() =>
  import('@/pages/PenggunaPage').then((m) => ({ default: m.PenggunaPage })),
)
const AuditPage = lazy(() => import('@/pages/AuditPage').then((m) => ({ default: m.AuditPage })))
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

/** Rute privat: hanya dapat diakses setelah login. */
function ButuhLogin() {
  const { status } = useAuth()
  const lokasi = useLocation()

  if (status === 'memuat') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner ukuran="lg" label="Memuat sesi" />
      </div>
    )
  }

  if (status !== 'masuk') {
    return <Navigate to="/masuk" state={{ dari: lokasi.pathname }} replace />
  }

  return <Outlet />
}

/** Rute yang hanya boleh dibuka pengguna dengan peran tertentu. */
function ButuhPeran({ peran }: { peran: Peran[] }) {
  const { pengguna } = useAuth()

  if (!pengguna || !peran.includes(pengguna.peran)) {
    return <AksesDitolak />
  }

  return <Outlet />
}

/** Halaman yang tampil saat pengguna membuka rute di luar kewenangannya. */
function AksesDitolak() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-aksen-50 text-aksen-600 ring-1 ring-aksen-200">
        <ShieldAlert className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">Akses Ditolak</h1>
      <p className="mt-1 max-w-md text-sm text-slate-500">
        Peran Anda tidak memiliki izin untuk membuka halaman ini. Hubungi administrator bila Anda
        merasa ini keliru.
      </p>
      <Link to="/" className="mt-5">
        <Button varian="outline">Kembali ke Dasbor</Button>
      </Link>
    </div>
  )
}

/** Halaman publik: bila sudah login, arahkan ke dasbor. */
function SudahMasuk() {
  const { status } = useAuth()

  if (status === 'memuat') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner ukuran="lg" label="Memuat sesi" />
      </div>
    )
  }

  if (status === 'masuk') return <Navigate to="/" replace />

  return <LoginPage />
}

export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner ukuran="lg" label="Memuat halaman" />
        </div>
      }
    >
      <Routes>
        <Route path="/masuk" element={<SudahMasuk />} />

        <Route element={<ButuhLogin />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/produksi" element={<ProduksiPage />} />
            <Route path="/persediaan" element={<PersediaanPage />} />
            <Route path="/penjualan" element={<PenjualanPage />} />
            <Route path="/laporan" element={<LaporanPage />} />
            <Route path="/analitik" element={<AnalitikPage />} />

            <Route element={<ButuhPeran peran={['pengurus', 'admin']} />}>
              <Route path="/pengguna" element={<PenggunaPage />} />
            </Route>

            <Route element={<ButuhPeran peran={['pengurus', 'admin']} />}>
              <Route path="/audit" element={<AuditPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}

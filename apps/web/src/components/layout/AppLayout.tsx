import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BarChart3,
  Egg,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ScrollText,
  ShoppingCart,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/cn'
import type { Peran } from '@/types/api'
import { labelPeran } from '@/components/ui/Badge'

interface ItemMenu {
  ke: string
  label: string
  ikon: typeof LayoutDashboard
  peran?: Peran[]
  akhir?: boolean
}

const MENU: ItemMenu[] = [
  { ke: '/', label: 'Dasbor', ikon: LayoutDashboard, akhir: true },
  { ke: '/produksi', label: 'Produksi', ikon: Egg },
  { ke: '/persediaan', label: 'Persediaan', ikon: Package },
  { ke: '/penjualan', label: 'Penjualan', ikon: ShoppingCart },
  { ke: '/laporan', label: 'Laporan', ikon: FileBarChart },
  { ke: '/analitik', label: 'Analitik', ikon: TrendingUp },
  { ke: '/pengguna', label: 'Pengguna', ikon: Users, peran: ['pengurus', 'admin'] },
  { ke: '/audit', label: 'Jejak Audit', ikon: ScrollText, peran: ['pengurus', 'admin'] },
]

export function AppLayout() {
  const { pengguna, keluar, punyaPeran } = useAuth()
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false)
  const lokasi = useLocation()

  useEffect(() => {
    setSidebarTerbuka(false)
  }, [lokasi.pathname])

  const menuTersedia = MENU.filter((item) => !item.peran || punyaPeran(...item.peran))

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Egg className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-semibold tracking-tight text-slate-900">SITELUR</p>
            <p className="text-xs text-slate-500">BUMDes Telgawah</p>
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 space-y-1 overflow-y-auto p-3">
          {menuTersedia.map((item) => (
            <TautanMenu key={item.ke} item={item} />
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <RingkasanPengguna onKeluar={keluar} />
        </div>
      </aside>

      {/* Sidebar mobile (overlay) */}
      {sidebarTerbuka ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setSidebarTerbuka(false)}
            aria-hidden="true"
          />
          <aside className="relative flex h-full w-72 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <p className="text-sm font-semibold text-slate-900">Menu</p>
              <button
                type="button"
                onClick={() => setSidebarTerbuka(false)}
                aria-label="Tutup menu navigasi"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Navigasi utama (seluler)" className="flex-1 space-y-1 overflow-y-auto p-3">
              {menuTersedia.map((item) => (
                <TautanMenu key={item.ke} item={item} />
              ))}
            </nav>
            <div className="border-t border-slate-200 p-3">
              <RingkasanPengguna onKeluar={keluar} />
            </div>
          </aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarTerbuka(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={sidebarTerbuka}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {pengguna?.nama_pengguna ?? 'Pengguna'}
            </p>
            <p className="truncate text-xs text-slate-500">
              {pengguna ? labelPeran(pengguna.peran) : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={keluar}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <LogOut className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function TautanMenu({ item }: { item: ItemMenu }) {
  const Ikon = item.ikon
  return (
    <NavLink
      to={item.ke}
      end={item.akhir}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
          isActive
            ? 'bg-brand-50 text-brand-800'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
        )
      }
    >
      <Ikon className="size-4 shrink-0" aria-hidden="true" />
      {item.label}
    </NavLink>
  )
}

function RingkasanPengguna({ onKeluar }: { onKeluar: () => void }) {
  const { pengguna } = useAuth()
  if (!pengguna) return null

  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <p className="truncate text-sm font-medium text-slate-800">{pengguna.nama_pengguna}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
        <BarChart3 className="size-3" aria-hidden="true" />
        {labelPeran(pengguna.peran)}
      </p>
      <button
        type="button"
        onClick={onKeluar}
        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
      >
        <LogOut className="size-3.5" aria-hidden="true" />
        Keluar
      </button>
    </div>
  )
}

/** Judul halaman standar agar konsisten antar halaman. */
export function JudulHalaman({
  judul,
  deskripsi,
  aksi,
}: {
  judul: string
  deskripsi?: string
  aksi?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{judul}</h1>
        {deskripsi ? <p className="mt-1 text-sm text-slate-500">{deskripsi}</p> : null}
      </div>
      {aksi ? <div className="flex flex-wrap gap-2">{aksi}</div> : null}
    </div>
  )
}

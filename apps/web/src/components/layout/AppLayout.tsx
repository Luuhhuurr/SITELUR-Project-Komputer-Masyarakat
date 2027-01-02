import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ChevronRight,
  Egg,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  X,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useTema } from '@/context/TemaContext'
import { cn } from '@/lib/cn'
import { formatTanggal, hariIni } from '@/lib/format'
import { labelPeran } from '@/components/ui/Badge'
import { MENU, labelRute, type ItemMenu } from './menu'
import { PalettePerintah } from './PalettePerintah'

export function AppLayout() {
  const { pengguna, keluar, punyaPeran } = useAuth()
  const { tema, gantiTema } = useTema()
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false)
  const [sidebarKecil, setSidebarKecil] = useState(false)
  const [paletteTerbuka, setPaletteTerbuka] = useState(false)
  const lokasi = useLocation()

  useEffect(() => {
    setSidebarTerbuka(false)
  }, [lokasi.pathname])

  useEffect(() => {
    const padaPintasan = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteTerbuka((sebelumnya) => !sebelumnya)
      }
    }
    document.addEventListener('keydown', padaPintasan)
    return () => document.removeEventListener('keydown', padaPintasan)
  }, [])

  const menuTersedia = MENU.filter((item) => !item.peran || punyaPeran(...item.peran))

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar desktop */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-slate-200 bg-white/95 backdrop-blur lg:flex transition-[width] duration-300 ease-out',
          sidebarKecil ? 'w-20' : 'w-64',
        )}
      >
        <div className={cn('flex items-center border-b border-slate-200 px-4 py-4', sidebarKecil ? 'justify-center' : 'gap-3')}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-white shadow-md shadow-brand-800/20">
            <Egg className="size-5 teks-putih" aria-hidden="true" />
          </span>
          {!sidebarKecil ? (
            <div className="min-w-0">
              <p className="text-base font-bold tracking-tight text-slate-900">SITELUR</p>
              <p className="truncate text-[11px] font-medium text-brand-700">BUMDes Telgawah</p>
            </div>
          ) : null}
        </div>

        <nav aria-label="Navigasi utama" className="kartu-scroll flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!sidebarKecil ? (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Menu utama
            </p>
          ) : null}
          {menuTersedia.map((item) => (
            <TautanMenu key={item.ke} item={item} ringkas={sidebarKecil} />
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          {!sidebarKecil ? <RingkasanPengguna onKeluar={keluar} /> : null}
          <button
            type="button"
            onClick={() => setSidebarKecil((sebelumnya) => !sebelumnya)}
            aria-label={sidebarKecil ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            title={sidebarKecil ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className={cn(
              'mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800',
              sidebarKecil && 'justify-center px-0',
            )}
          >
            {sidebarKecil ? (
              <PanelLeftOpen className="size-4" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="size-4" aria-hidden="true" />
                Ciutkan menu
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Sidebar mobile (overlay) */}
      {sidebarTerbuka ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setSidebarTerbuka(false)}
            aria-hidden="true"
          />
          <aside className="animasi-masuk relative flex h-full w-72 flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 teks-putih">
                  <Egg className="size-5 teks-putih" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">SITELUR</p>
                  <p className="text-[11px] text-brand-700">BUMDes Telgawah</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarTerbuka(false)}
                aria-label="Tutup menu navigasi"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Navigasi utama (seluler)" className="kartu-scroll flex-1 space-y-1 overflow-y-auto p-3">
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

      <div className={cn('transition-[padding] duration-300 ease-out', sidebarKecil ? 'lg:pl-20' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarTerbuka(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={sidebarTerbuka}
            className="rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          {/* Breadcrumb ringkas */}
          <div className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
            <span className="text-slate-400">BUMDes Telgawah</span>
            <ChevronRight className="size-4 text-slate-300" aria-hidden="true" />
            <span className="font-semibold text-slate-800">{labelRute(lokasi.pathname)}</span>
          </div>

          <div className="min-w-0 flex-1 sm:hidden">
            <p className="truncate text-sm font-semibold text-slate-900">{labelRute(lokasi.pathname)}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteTerbuka(true)}
              aria-label="Buka pencarian cepat"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-500 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800"
            >
              <Search className="size-4" aria-hidden="true" />
              <span className="hidden md:inline">Cari halaman</span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-semibold text-slate-400 md:inline">
                Ctrl K
              </kbd>
            </button>

            <span className="hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-500 xl:inline">
              {formatTanggal(hariIni())}
            </span>

            <button
              type="button"
              onClick={gantiTema}
              aria-label={tema === 'gelap' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
              title={tema === 'gelap' ? 'Tema terang' : 'Tema gelap'}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
            >
              {tema === 'gelap' ? (
                <Sun className="size-4" aria-hidden="true" />
              ) : (
                <Moon className="size-4" aria-hidden="true" />
              )}
            </button>

            <div className="hidden items-center gap-2 border-l border-slate-200 pl-3 sm:flex">
              <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                {(pengguna?.nama_pengguna ?? 'P').slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="max-w-32 truncate text-xs font-semibold text-slate-800">
                  {pengguna?.nama_pengguna ?? 'Pengguna'}
                </p>
                <p className="text-[10px] text-slate-500">
                  {pengguna ? labelPeran(pengguna.peran) : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={keluar}
              aria-label="Keluar dari aplikasi"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden lg:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
          <div key={lokasi.pathname} className="animasi-masuk">
            <Outlet />
          </div>
        </main>
      </div>

      <PalettePerintah
        terbuka={paletteTerbuka}
        onTutup={() => setPaletteTerbuka(false)}
        menuTersedia={menuTersedia}
      />
    </div>
  )
}

function TautanMenu({ item, ringkas = false }: { item: ItemMenu; ringkas?: boolean }) {
  const Ikon = item.ikon
  return (
    <NavLink
      to={item.ke}
      end={item.akhir}
      title={ringkas ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
          ringkas && 'justify-center px-0',
          isActive
            ? 'bg-gradient-to-r from-brand-50 to-brand-100/70 text-brand-800'
            : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span
              aria-hidden="true"
              className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-600"
            />
          ) : null}
          <Ikon
            className={cn(
              'size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110',
              isActive ? 'text-brand-700' : 'text-slate-400 group-hover:text-slate-700',
            )}
            aria-hidden="true"
          />
          {!ringkas ? <span>{item.label}</span> : null}
        </>
      )}
    </NavLink>
  )
}

function RingkasanPengguna({ onKeluar }: { onKeluar: () => void }) {
  const { pengguna } = useAuth()
  if (!pengguna) return null

  return (
    <div className="rounded-xl border border-brand-100 bg-gradient-to-br from-brand-50/80 to-aksen-50/50 p-3">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-bold teks-putih">
          {pengguna.nama_pengguna.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-slate-800">{pengguna.nama_pengguna}</p>
          <p className="text-[11px] text-slate-500">{labelPeran(pengguna.peran)}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onKeluar}
        className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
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
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="mt-1 hidden h-9 w-1 rounded-full bg-gradient-to-b from-brand-500 to-aksen-400 sm:block" />
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{judul}</h1>
          {deskripsi ? <p className="mt-1 text-sm text-slate-500">{deskripsi}</p> : null}
        </div>
      </div>
      {aksi ? <div className="flex flex-wrap gap-2">{aksi}</div> : null}
    </div>
  )
}

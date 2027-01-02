import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, Search, X } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { ItemMenu } from './menu'

export interface PalettePerintahProps {
  terbuka: boolean
  onTutup: () => void
  menuTersedia: ItemMenu[]
}

/** Pencarian cepat halaman (Ctrl+K / Cmd+K) dengan navigasi keyboard. */
export function PalettePerintah({ terbuka, onTutup, menuTersedia }: PalettePerintahProps) {
  const [kataKunci, setKataKunci] = useState('')
  const [indeks, setIndeks] = useState(0)
  const refCari = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  const hasil = useMemo(() => {
    const k = kataKunci.trim().toLowerCase()
    if (!k) return menuTersedia
    return menuTersedia.filter(
      (item) =>
        item.label.toLowerCase().includes(k) ||
        item.keterangan.toLowerCase().includes(k) ||
        item.ke.toLowerCase().includes(k),
    )
  }, [kataKunci, menuTersedia])

  useEffect(() => {
    if (!terbuka) {
      setKataKunci('')
      setIndeks(0)
      return
    }
    setIndeks(0)
    const bingkai = requestAnimationFrame(() => refCari.current?.focus())
    return () => cancelAnimationFrame(bingkai)
  }, [terbuka])

  useEffect(() => {
    setIndeks(0)
  }, [kataKunci])

  if (!terbuka) return null

  const pilih = (item: ItemMenu) => {
    navigate(item.ke)
    onTutup()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onTutup()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndeks((sebelumnya) => (hasil.length ? (sebelumnya + 1) % hasil.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndeks((sebelumnya) => (hasil.length ? (sebelumnya - 1 + hasil.length) % hasil.length : 0))
    } else if (event.key === 'Enter' && hasil[indeks]) {
      event.preventDefault()
      pilih(hasil[indeks])
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]"
      onKeyDown={onKeyDown}
    >
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
        onClick={onTutup}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pencarian cepat halaman"
        className="animasi-masuk relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
          <input
            ref={refCari}
            type="text"
            value={kataKunci}
            onChange={(event) => setKataKunci(event.target.value)}
            placeholder="Cari halaman atau fitur…"
            aria-label="Cari halaman atau fitur"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-hasil"
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup pencarian cepat"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <ul id="palette-hasil" role="listbox" aria-label="Daftar halaman" className="kartu-scroll max-h-80 overflow-y-auto p-2">
          {hasil.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-slate-500">
              Tidak ada halaman yang cocok dengan “{kataKunci}”.
            </li>
          ) : (
            hasil.map((item, posisi) => {
              const Ikon = item.ikon
              const aktif = posisi === indeks
              return (
                <li key={item.ke} role="option" aria-selected={aktif}>
                  <button
                    type="button"
                    onMouseEnter={() => setIndeks(posisi)}
                    onClick={() => pilih(item)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
                      aktif ? 'bg-brand-50 text-brand-900' : 'text-slate-700 hover:bg-slate-50',
                    )}
                  >
                    <span
                      className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-lg',
                        aktif ? 'bg-brand-600 teks-putih' : 'bg-slate-100 text-slate-500',
                      )}
                    >
                      <Ikon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className="block truncate text-xs text-slate-500">{item.keterangan}</span>
                    </span>
                    {aktif ? (
                      <CornerDownLeft className="size-4 shrink-0 text-brand-600" aria-hidden="true" />
                    ) : null}
                  </button>
                </li>
              )
            })
          )}
        </ul>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>↑↓ pilih · Enter buka · Esc tutup</span>
          <span>SITELUR</span>
        </div>
      </div>
    </div>,
    document.body,
  )
}

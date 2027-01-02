import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type NadaBadge = 'netral' | 'sukses' | 'peringatan' | 'bahaya' | 'info'

const gayaNada: Record<NadaBadge, string> = {
  netral: 'bg-slate-100 text-slate-700 ring-slate-200',
  sukses: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  peringatan: 'bg-amber-50 text-amber-800 ring-amber-200',
  bahaya: 'bg-red-50 text-red-700 ring-red-200',
  info: 'bg-sky-50 text-sky-700 ring-sky-200',
}

export interface BadgeProps {
  children: ReactNode
  nada?: NadaBadge
  className?: string
}

export function Badge({ children, nada = 'netral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap shadow-2xs',
        gayaNada[nada],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Peta warna badge untuk status pesanan. */
export function nadaStatusPesanan(status: string): NadaBadge {
  switch (status) {
    case 'draft':
      return 'netral'
    case 'menunggu':
      return 'peringatan'
    case 'diserahkan':
      return 'info'
    case 'lunas':
      return 'sukses'
    case 'batal':
      return 'bahaya'
    default:
      return 'netral'
  }
}

/** Label status pesanan dalam Bahasa Indonesia. */
export function labelStatusPesanan(status: string): string {
  switch (status) {
    case 'draft':
      return 'Draft'
    case 'menunggu':
      return 'Menunggu'
    case 'diserahkan':
      return 'Diserahkan'
    case 'lunas':
      return 'Lunas'
    case 'batal':
      return 'Batal'
    default:
      return status
  }
}

/** Peta warna badge untuk status koreksi. */
export function nadaStatusKoreksi(status: string): NadaBadge {
  switch (status) {
    case 'usulan':
      return 'peringatan'
    case 'diterima':
      return 'sukses'
    case 'ditolak':
      return 'bahaya'
    case 'dibatalkan':
      return 'netral'
    default:
      return 'netral'
  }
}

/** Label status koreksi dalam Bahasa Indonesia. */
export function labelStatusKoreksi(status: string): string {
  switch (status) {
    case 'usulan':
      return 'Usulan'
    case 'diterima':
      return 'Diterima'
    case 'ditolak':
      return 'Ditolak'
    case 'dibatalkan':
      return 'Dibatalkan'
    default:
      return status
  }
}

/** Label jenis entri ledger. */
export function labelJenisLedger(jenis: string): string {
  switch (jenis) {
    case 'saldo_awal':
      return 'Saldo Awal'
    case 'masuk':
      return 'Masuk'
    case 'keluar':
      return 'Keluar'
    case 'koreksi':
      return 'Koreksi'
    default:
      return jenis
  }
}

/** Label peran pengguna. */
export function labelPeran(peran: string): string {
  switch (peran) {
    case 'petugas':
      return 'Petugas'
    case 'pengurus':
      return 'Pengurus'
    case 'admin':
      return 'Administrator'
    default:
      return peran
  }
}

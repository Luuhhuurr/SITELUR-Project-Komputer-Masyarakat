import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface StatCardProps {
  label: string
  nilai: ReactNode
  /** Keterangan tambahan di bawah nilai. */
  keterangan?: ReactNode
  ikon?: ReactNode
  /** Nada aksen kartu. */
  nada?: 'brand' | 'aksen' | 'bahaya' | 'netral'
  className?: string
}

const gayaNada = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  aksen: 'bg-aksen-50 text-aksen-700 ring-aksen-100',
  bahaya: 'bg-red-50 text-red-600 ring-red-100',
  netral: 'bg-slate-100 text-slate-600 ring-slate-200',
} as const

export function StatCard({
  label,
  nilai,
  keterangan,
  ikon,
  nada = 'brand',
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm',
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{nilai}</p>
        {keterangan ? <p className="mt-1 text-xs text-slate-500">{keterangan}</p> : null}
      </div>
      {ikon ? (
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg ring-1', gayaNada[nada])}>
          {ikon}
        </span>
      ) : null}
    </div>
  )
}

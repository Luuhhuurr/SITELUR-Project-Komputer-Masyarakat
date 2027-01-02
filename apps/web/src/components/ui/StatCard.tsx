import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface StatCardProps {
  label: string
  nilai: ReactNode
  /** Keterangan tambahan di bawah nilai. */
  keterangan?: ReactNode
  ikon?: ReactNode
  /** Nada aksen kartu. */
  nada?: 'brand' | 'aksen' | 'bahaya' | 'netral'
  /** Arah perubahan untuk indikator tren kecil. */
  tren?: 'naik' | 'turun' | 'stabil'
  /** Teks tren, mis. "+12,5%". */
  persenTren?: string
  /** Deretan angka untuk sparkline mini di sudut kanan bawah. */
  sparkline?: number[]
  className?: string
}

const gayaNada = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-100',
  aksen: 'bg-aksen-50 text-aksen-700 ring-aksen-100',
  bahaya: 'bg-red-50 text-red-600 ring-red-100',
  netral: 'bg-slate-100 text-slate-600 ring-slate-200',
} as const

const garisAtas = {
  brand: 'from-brand-500 via-brand-400 to-transparent',
  aksen: 'from-aksen-500 via-aksen-300 to-transparent',
  bahaya: 'from-red-500 via-red-300 to-transparent',
  netral: 'from-slate-400 via-slate-200 to-transparent',
} as const

const gayaTren = {
  naik: { warna: 'text-emerald-600', Ikon: ArrowUpRight },
  turun: { warna: 'text-red-600', Ikon: ArrowDownRight },
  stabil: { warna: 'text-slate-500', Ikon: Minus },
} as const

function Sparkline({ data, nada }: { data: number[]; nada: StatCardProps['nada'] }) {
  if (data.length < 2) return null
  const minimum = Math.min(...data)
  const maximum = Math.max(...data)
  const rentang = maximum - minimum || 1
  const titik = data
    .map((nilai, indeks) => {
      const x = (indeks / (data.length - 1)) * 80
      const y = 22 - ((nilai - minimum) / rentang) * 18
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const warna =
    nada === 'aksen' ? 'var(--color-aksen-500)' : nada === 'bahaya' ? '#ef4444' : 'var(--color-brand-500)'

  return (
    <svg viewBox="0 0 80 24" className="mt-2 h-6 w-20" aria-hidden="true">
      <polyline points={titik} fill="none" stroke={warna} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function StatCard({
  label,
  nilai,
  keterangan,
  ikon,
  nada = 'brand',
  tren,
  persenTren,
  sparkline,
  className,
}: StatCardProps) {
  const infoTren = tren ? gayaTren[tren] : null

  return (
    <div className={cn('permukaan-kartu kartu-angkat relative overflow-hidden p-4', className)}>
      <span
        aria-hidden="true"
        className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', garisAtas[nada])}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{nilai}</p>
        </div>
        {ikon ? (
          <span
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-105',
              gayaNada[nada],
            )}
          >
            {ikon}
          </span>
        ) : null}
      </div>

      {keterangan || infoTren ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          {keterangan ? <p className="text-xs text-slate-500">{keterangan}</p> : null}
          {infoTren && persenTren ? (
            <span className={cn('inline-flex items-center gap-0.5 text-xs font-semibold', infoTren.warna)}>
              <infoTren.Ikon className="size-3.5" aria-hidden="true" />
              {persenTren}
            </span>
          ) : null}
        </div>
      ) : null}

      {sparkline ? <Sparkline data={sparkline} nada={nada} /> : null}
    </div>
  )
}

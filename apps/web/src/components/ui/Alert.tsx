import { AlertCircle, CheckCircle2, Info, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type NadaAlert = 'info' | 'sukses' | 'peringatan' | 'bahaya'

const gayaAlert: Record<NadaAlert, { wrapper: string; ikon: string }> = {
  info: { wrapper: 'border-sky-200 bg-sky-50 text-sky-900', ikon: 'text-sky-600' },
  sukses: { wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-900', ikon: 'text-emerald-600' },
  peringatan: { wrapper: 'border-amber-200 bg-amber-50 text-amber-900', ikon: 'text-amber-600' },
  bahaya: { wrapper: 'border-red-200 bg-red-50 text-red-900', ikon: 'text-red-600' },
}

const ikonAlert: Record<NadaAlert, typeof Info> = {
  info: Info,
  sukses: CheckCircle2,
  peringatan: AlertCircle,
  bahaya: XCircle,
}

export interface AlertProps {
  nada?: NadaAlert
  judul?: ReactNode
  children?: ReactNode
  /** Aksi di sisi kanan (mis. tombol "Coba lagi"). */
  aksi?: ReactNode
  className?: string
  /** Sembunyikan ikon (dipakai untuk pesan ringkas di dalam form). */
  tanpaIkon?: boolean
}

export function Alert({
  nada = 'info',
  judul,
  children,
  aksi,
  className,
  tanpaIkon = false,
}: AlertProps) {
  const Ikon = ikonAlert[nada]
  const gaya = gayaAlert[nada]

  return (
    <div
      role={nada === 'bahaya' ? 'alert' : 'status'}
      className={cn(
        'animasi-masuk flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xs',
        gaya.wrapper,
        className,
      )}
    >
      {!tanpaIkon ? <Ikon className={cn('mt-0.5 size-5 shrink-0', gaya.ikon)} aria-hidden="true" /> : null}
      <div className="min-w-0 flex-1">
        {judul ? <p className="font-semibold">{judul}</p> : null}
        {children ? <div className={judul ? 'mt-0.5' : undefined}>{children}</div> : null}
      </div>
      {aksi ? <div className="shrink-0">{aksi}</div> : null}
    </div>
  )
}

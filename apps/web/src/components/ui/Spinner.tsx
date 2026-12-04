import { cn } from '@/lib/cn'

export interface SpinnerProps {
  className?: string
  /** Label terbaca screen reader; teks visual disembunyikan bila `sembunyi` true. */
  label?: string
  sembunyi?: boolean
  ukuran?: 'sm' | 'md' | 'lg'
}

const gayaUkuran = {
  sm: 'size-4 border-2',
  md: 'size-6 border-2',
  lg: 'size-8 border-[3px]',
} as const

export function Spinner({
  className,
  label = 'Memuat data',
  sembunyi = false,
  ukuran = 'md',
}: SpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center gap-2', className)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'animate-spin rounded-full border-slate-300 border-t-brand-700',
          gayaUkuran[ukuran],
        )}
      />
      {sembunyi ? <span className="sr-only">{label}</span> : <span className="text-sm text-slate-500">{label}</span>}
    </span>
  )
}

/** Baris kerangka untuk tabel saat memuat. */
export function TableSkeleton({ baris = 5, kolom = 5 }: { baris?: number; kolom?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: baris }).map((_, i) => (
        <div key={i} className="flex gap-3">
          {Array.from({ length: kolom }).map((__, j) => (
            <div
              key={j}
              className="h-4 flex-1 animate-pulse rounded bg-slate-100"
              style={{ animationDelay: `${(i * kolom + j) * 30}ms` }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

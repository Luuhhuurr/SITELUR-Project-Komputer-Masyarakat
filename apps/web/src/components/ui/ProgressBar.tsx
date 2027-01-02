import { cn } from '@/lib/cn'

export interface ProgressBarProps {
  /** Nilai 0..100. */
  nilai: number
  /** Label untuk pembaca layar; bila diisi, bar disembunyikan secara visual. */
  label?: string
  /** Warna isi bar sesuai token Tailwind. */
  warna?: 'brand' | 'aksen' | 'bahaya' | 'sukses' | 'peringatan'
  className?: string
}

const gayaWarna: Record<NonNullable<ProgressBarProps['warna']>, string> = {
  brand: 'bg-gradient-to-r from-brand-700 to-brand-400',
  aksen: 'bg-gradient-to-r from-aksen-600 to-aksen-300',
  bahaya: 'bg-gradient-to-r from-red-600 to-red-400',
  sukses: 'bg-gradient-to-r from-emerald-600 to-emerald-400',
  peringatan: 'bg-gradient-to-r from-amber-600 to-amber-300',
}

/** Bar kemajuan sederhana untuk skor 0..100. */
export function ProgressBar({
  nilai,
  label,
  warna = 'brand',
  className,
}: ProgressBarProps) {
  const persen = Math.max(0, Math.min(100, Number.isFinite(nilai) ? nilai : 0))

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(persen)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('h-2.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/70', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', gayaWarna[warna])}
        style={{ width: `${persen}%` }}
      />
    </div>
  )
}

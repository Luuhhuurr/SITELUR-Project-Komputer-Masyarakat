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
  brand: 'bg-brand-600',
  aksen: 'bg-aksen-500',
  bahaya: 'bg-red-600',
  sukses: 'bg-emerald-600',
  peringatan: 'bg-amber-500',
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
      className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-200', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width]', gayaWarna[warna])}
        style={{ width: `${persen}%` }}
      />
    </div>
  )
}

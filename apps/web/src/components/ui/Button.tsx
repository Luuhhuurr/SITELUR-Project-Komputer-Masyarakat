import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type VarianButton = 'utama' | 'sekunder' | 'outline' | 'halus' | 'bahaya'
export type UkuranButton = 'sm' | 'md' | 'lg'

const gayaDasar =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100'

const gayaVarian: Record<VarianButton, string> = {
  utama: 'bg-gradient-to-b from-brand-600 to-brand-700 teks-putih shadow-sm shadow-brand-800/20 hover:from-brand-700 hover:to-brand-800 hover:shadow-md focus-visible:outline-brand-700',
  sekunder: 'bg-brand-100 text-brand-900 hover:bg-brand-200 focus-visible:outline-brand-700',
  outline:
    'border border-slate-200 bg-white text-slate-700 shadow-xs hover:border-brand-200 hover:bg-brand-50/60 hover:text-brand-800 focus-visible:outline-slate-500',
  halus: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-500',
  bahaya: 'bg-red-600 teks-putih shadow-sm hover:bg-red-700 hover:shadow-md focus-visible:outline-red-600',
}

const gayaUkuran: Record<UkuranButton, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-5 text-base',
}

/** Kelas tombol untuk elemen non-`button` (mis. `Link` react-router). */
export function kelasButton(
  varian: VarianButton = 'utama',
  ukuran: UkuranButton = 'md',
  kelasTambahan?: string,
): string {
  return cn(gayaDasar, gayaVarian[varian], gayaUkuran[ukuran], kelasTambahan)
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  varian?: VarianButton
  ukuran?: UkuranButton
  /** Menampilkan indikator memuat dan menonaktifkan interaksi. */
  memuat?: boolean
  ikonKiri?: ReactNode
  ikonKanan?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    varian = 'utama',
    ukuran = 'md',
    memuat = false,
    ikonKiri,
    ikonKanan,
    className,
    children,
    disabled,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || memuat}
      aria-busy={memuat || undefined}
      className={kelasButton(varian, ukuran, className)}
      {...props}
    >
      {memuat ? (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        ikonKiri
      )}
      {children}
      {!memuat && ikonKanan}
    </button>
  )
})

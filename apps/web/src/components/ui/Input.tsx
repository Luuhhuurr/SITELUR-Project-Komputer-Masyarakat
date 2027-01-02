import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode
  /** Pesan galat per-field (dari validasi zod atau `ApiRequestError.detail`). */
  galat?: string
  /** Teks bantuan di bawah input. */
  petunjuk?: ReactNode
  /** Awalan visual, mis. "Rp". */
  prefiks?: string
  required?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, galat, petunjuk, prefiks, className, id, required, ...props },
  ref,
) {
  const idOtomatis = useId()
  const idInput = id ?? idOtomatis
  const idGalat = `${idInput}-galat`
  const idPetunjuk = `${idInput}-petunjuk`

  const deskripsi = [galat ? idGalat : null, petunjuk ? idPetunjuk : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={idInput}
          className={cn(
            'mb-1.5 block text-sm font-medium text-slate-700',
            required && "after:ml-0.5 after:text-red-600 after:content-['*']",
          )}
        >
          {label}
        </label>
      ) : null}

      <div className="relative">
        {prefiks ? (
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-slate-500">
            {prefiks}
          </span>
        ) : null}
        <input
          ref={ref}
          id={idInput}
          required={required}
          aria-invalid={galat ? true : undefined}
          aria-describedby={deskripsi || undefined}
          className={cn(
            'block w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-all duration-200 focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15',
            'placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500',
            galat ? 'border-red-400 focus-visible:outline-red-500' : 'border-slate-300 focus-visible:outline-brand-600',
            prefiks ? 'pl-10' : '',
            className,
          )}
          {...props}
        />
      </div>

      {galat ? (
        <p id={idGalat} className="mt-1.5 text-sm text-red-600">
          {galat}
        </p>
      ) : null}
      {!galat && petunjuk ? (
        <p id={idPetunjuk} className="mt-1.5 text-sm text-slate-500">
          {petunjuk}
        </p>
      ) : null}
    </div>
  )
})

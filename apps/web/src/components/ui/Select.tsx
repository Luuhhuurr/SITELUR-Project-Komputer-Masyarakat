import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { cn } from '@/lib/cn'

export interface OpsiSelect {
  value: string
  label: string
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: ReactNode
  galat?: string
  petunjuk?: ReactNode
  /** Opsi siap pakai; `placeholder` menjadi opsi kosong pertama. */
  opsi?: OpsiSelect[]
  placeholder?: string
  required?: boolean
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, galat, petunjuk, opsi, placeholder, className, id, required, children, ...props },
  ref,
) {
  const idOtomatis = useId()
  const idSelect = id ?? idOtomatis
  const idGalat = `${idSelect}-galat`
  const idPetunjuk = `${idSelect}-petunjuk`

  const deskripsi = [galat ? idGalat : null, petunjuk ? idPetunjuk : null]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="w-full">
      {label ? (
        <label
          htmlFor={idSelect}
          className={cn(
            'mb-1.5 block text-sm font-medium text-slate-700',
            required && "after:ml-0.5 after:text-red-600 after:content-['*']",
          )}
        >
          {label}
        </label>
      ) : null}

      <select
        ref={ref}
        id={idSelect}
        required={required}
        aria-invalid={galat ? true : undefined}
        aria-describedby={deskripsi || undefined}
        className={cn(
          'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors',
          'disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500',
          galat ? 'border-red-400' : 'border-slate-300',
          className,
        )}
        {...props}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {opsi?.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
        {children}
      </select>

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

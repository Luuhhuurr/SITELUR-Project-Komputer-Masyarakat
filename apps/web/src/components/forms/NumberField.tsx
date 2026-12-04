import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/cn'
import { useFormField } from './FormField'

export interface NumberFieldProps {
  name: string
  /** Placeholder contoh, mis. "0,00". */
  placeholder?: string
  /** Awalan satuan, mis. "kg". */
  satuan?: string
  min?: number
  max?: number
  step?: number | string
  disabled?: boolean
  className?: string
}

/** Input angka yang terhubung ke react-hook-form (nilai dikirim sebagai number). */
export function NumberField({
  name,
  placeholder,
  satuan,
  min,
  max,
  step = 'any',
  disabled,
  className,
}: NumberFieldProps) {
  const { register } = useFormContext()
  const { id, galat } = useFormField()

  return (
    <div className="relative">
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        className={cn(
          'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors',
          'placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100',
          galat ? 'border-red-400' : 'border-slate-300',
          satuan ? 'pr-14' : '',
          className,
        )}
        {...register(name, { valueAsNumber: true })}
      />
      {satuan ? (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-slate-500">
          {satuan}
        </span>
      ) : null}
    </div>
  )
}

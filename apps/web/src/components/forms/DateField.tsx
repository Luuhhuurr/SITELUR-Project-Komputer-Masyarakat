import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/cn'
import { useFormField } from './FormField'

export interface DateFieldProps {
  name: string
  min?: string
  max?: string
  disabled?: boolean
  className?: string
}

/** Input tanggal `YYYY-MM-DD` yang terhubung ke react-hook-form. */
export function DateField({ name, min, max, disabled, className }: DateFieldProps) {
  const { register } = useFormContext()
  const { id, galat } = useFormField()

  return (
    <input
      id={id}
      type="date"
      min={min}
      max={max}
      disabled={disabled}
      aria-invalid={galat ? true : undefined}
      aria-describedby={galat ? `${id}-galat` : undefined}
      className={cn(
        'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors',
        'disabled:cursor-not-allowed disabled:bg-slate-100',
        galat ? 'border-red-400' : 'border-slate-300',
        className,
      )}
      {...register(name)}
    />
  )
}

import { useFormContext } from 'react-hook-form'
import { cn } from '@/lib/cn'
import { useFormField } from './FormField'

export interface TextFieldProps {
  name: string
  placeholder?: string
  rows?: number
  maxLength?: number
  disabled?: boolean
  className?: string
  multiline?: boolean
  /** Tipe input untuk mode baris tunggal. */
  type?: 'text' | 'password' | 'email' | 'search' | 'tel'
  autoComplete?: string
  autoFocus?: boolean
}

/** Input teks (atau textarea) yang terhubung ke react-hook-form. */
export function TextField({
  name,
  placeholder,
  rows = 3,
  maxLength,
  disabled,
  className,
  multiline = false,
  type = 'text',
  autoComplete,
  autoFocus,
}: TextFieldProps) {
  const { register } = useFormContext()
  const { id, galat } = useFormField()

  const kelas = cn(
    'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors',
    'placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100',
    galat ? 'border-red-400' : 'border-slate-300',
    className,
  )

  if (multiline) {
    return (
      <textarea
        id={id}
        rows={rows}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        autoComplete={autoComplete}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        className={kelas}
        {...register(name)}
      />
    )
  }

  return (
    <input
      id={id}
      type={type}
      placeholder={placeholder}
      maxLength={maxLength}
      disabled={disabled}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      aria-invalid={galat ? true : undefined}
      aria-describedby={galat ? `${id}-galat` : undefined}
      className={kelas}
      {...register(name)}
    />
  )
}

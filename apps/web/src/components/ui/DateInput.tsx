import { forwardRef, type InputHTMLAttributes } from 'react'
import { Input, type InputProps } from './Input'

export interface DateInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'>,
    Pick<InputProps, 'label' | 'galat' | 'petunjuk' | 'required'> {
  nilai: string
  onUbah: (nilai: string) => void
}

/**
 * Input tanggal dengan format `YYYY-MM-DD` agar konsisten dengan kontrak API.
 * Nilai dikontrol dari luar agar mudah disinkronkan dengan react-hook-form.
 */
export const DateInput = forwardRef<HTMLInputElement, DateInputProps>(function DateInput(
  { nilai, onUbah, label, galat, petunjuk, required, className, id, ...props },
  ref,
) {
  return (
    <Input
      ref={ref}
      id={id}
      type="date"
      label={label}
      galat={galat}
      petunjuk={petunjuk}
      required={required}
      value={nilai}
      min={props.min}
      max={props.max}
      onChange={(event) => onUbah(event.target.value)}
      className={className}
    />
  )
})

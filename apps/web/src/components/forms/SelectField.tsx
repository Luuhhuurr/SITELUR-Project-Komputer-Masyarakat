import { useFormContext } from 'react-hook-form'
import { Select, type OpsiSelect } from '@/components/ui/Select'
import { useFormField } from './FormField'

export interface SelectFieldProps {
  name: string
  opsi?: OpsiSelect[]
  placeholder?: string
  disabled?: boolean
  className?: string
}

/** Dropdown yang terhubung ke react-hook-form. */
export function SelectField({
  name,
  opsi,
  placeholder,
  disabled,
  className,
}: SelectFieldProps) {
  const { register } = useFormContext()
  const { id, galat } = useFormField()

  return (
    <Select
      id={id}
      opsi={opsi}
      placeholder={placeholder}
      disabled={disabled}
      className={className}
      aria-invalid={galat ? true : undefined}
      aria-describedby={galat ? `${id}-galat` : undefined}
      {...register(name)}
    />
  )
}

import { createContext, useContext, useId, type ReactNode } from 'react'
import { get, useFormContext } from 'react-hook-form'
import { cn } from '@/lib/cn'

interface NilaiFormField {
  id: string
  name: string
  galat: string | undefined
  petunjuk: ReactNode
}

const FormFieldContext = createContext<NilaiFormField | null>(null)

export interface FormFieldProps {
  /** Nama field pada form (sesuai skema zod). */
  name: string
  label: ReactNode
  petunjuk?: ReactNode
  required?: boolean
  children?: ReactNode
  className?: string
}

/**
 * Pembungkus field form: menyatukan label, pesan galat, dan aksesibilitas
 * (`htmlFor` + `aria-describedby`) untuk input di dalamnya.
 */
export function FormField({
  name,
  label,
  petunjuk,
  required = false,
  children,
  className,
}: FormFieldProps) {
  const { formState } = useFormContext()
  const idOtomatis = useId()
  const idField = `${idOtomatis}-${name}`

  const galat = get(formState.errors, name)
  const pesanGalat =
    galat && typeof galat === 'object' && 'message' in galat
      ? String((galat as { message?: unknown }).message ?? '')
      : undefined

  const idGalat = `${idField}-galat`
  const idPetunjuk = `${idField}-petunjuk`

  const nilai: NilaiFormField = {
    id: idField,
    name,
    galat: pesanGalat || undefined,
    petunjuk,
  }

  return (
    <FormFieldContext.Provider value={nilai}>
      <div className={className}>
        <label
          htmlFor={idField}
          className={cn(
            'mb-1.5 block text-sm font-medium text-slate-700',
            required && "after:ml-0.5 after:text-red-600 after:content-['*']",
          )}
        >
          {label}
        </label>

        {children}

        {pesanGalat ? (
          <p id={idGalat} role="alert" className="mt-1.5 text-sm text-red-600">
            {pesanGalat}
          </p>
        ) : null}
        {!pesanGalat && petunjuk ? (
          <p id={idPetunjuk} className="mt-1.5 text-sm text-slate-500">
            {petunjuk}
          </p>
        ) : null}
      </div>
    </FormFieldContext.Provider>
  )
}

/** Data konteks field untuk dipakai komponen input di bawah FormField. */
export function useFormField(): NilaiFormField {
  const konteks = useContext(FormFieldContext)
  if (!konteks) {
    throw new Error('useFormField harus dipakai di dalam <FormField>.')
  }
  return konteks
}

/** Pesan galat untuk field tertentu dari galat mutate (API). */
export function pesanGalatField(
  galat: unknown,
  namaField: string,
): string | undefined {
  if (!galat || typeof galat !== 'object') return undefined
  const detail = (galat as { fieldErrors?: Record<string, string[]> }).fieldErrors
  if (!detail) return undefined
  const daftar = detail[namaField]
  return daftar && daftar.length > 0 ? daftar[0] : undefined
}

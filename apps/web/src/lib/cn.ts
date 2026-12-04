/**
 * Gabungkan nama kelas Tailwind secara aman tanpa dependensi tambahan.
 *
 * Mendukung string, array, dan objek bernilai boolean seperti `clsx`.
 */
export type ClassValue =
  | string
  | number
  | null
  | undefined
  | false
  | ClassValue[]
  | { [key: string]: boolean | null | undefined }

export function cn(...inputs: ClassValue[]): string {
  const hasil: string[] = []

  const dorong = (nilai: ClassValue): void => {
    if (nilai === null || nilai === undefined || nilai === false || nilai === '') return
    if (typeof nilai === 'string' || typeof nilai === 'number') {
      hasil.push(String(nilai))
      return
    }
    if (Array.isArray(nilai)) {
      for (const item of nilai) dorong(item)
      return
    }
    if (typeof nilai === 'object') {
      for (const [kunci, aktif] of Object.entries(nilai)) {
        if (aktif) hasil.push(kunci)
      }
    }
  }

  for (const input of inputs) dorong(input)
  return hasil.join(' ')
}

import { useEffect, useState } from 'react'

/** Tunda perubahan nilai sampai `jeda` milidetik tanpa aktivitas. */
export function useDebounce<T>(nilai: T, jeda = 300): T {
  const [nilaiTertunda, setNilaiTertunda] = useState(nilai)

  useEffect(() => {
    const timer = setTimeout(() => setNilaiTertunda(nilai), jeda)
    return () => clearTimeout(timer)
  }, [nilai, jeda])

  return nilaiTertunda
}

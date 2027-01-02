import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'

export type NadaToast = 'sukses' | 'galat' | 'info'

export interface ToastItem {
  id: number
  nada: NadaToast
  pesan: string
}

export interface ToastContextValue {
  sukses: (pesan: string) => void
  galat: (pesan: string) => void
  info: (pesan: string) => void
  tutup: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const gayaNada: Record<NadaToast, { kelas: string; Ikon: typeof Info }> = {
  sukses: { kelas: 'border-emerald-200 bg-white text-emerald-800', Ikon: CheckCircle2 },
  galat: { kelas: 'border-red-200 bg-white text-red-800', Ikon: TriangleAlert },
  info: { kelas: 'border-sky-200 bg-white text-sky-800', Ikon: Info },
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [daftar, setDaftar] = useState<ToastItem[]>([])
  const penghitung = useRef(0)

  const tutup = useCallback((id: number) => {
    setDaftar((sebelumnya) => sebelumnya.filter((item) => item.id !== id))
  }, [])

  const tambah = useCallback(
    (nada: NadaToast, pesan: string) => {
      penghitung.current += 1
      const id = penghitung.current
      setDaftar((sebelumnya) => [...sebelumnya, { id, nada, pesan }])
      setTimeout(() => tutup(id), 5000)
    },
    [tutup],
  )

  const nilai = useMemo<ToastContextValue>(
    () => ({
      sukses: (pesan: string) => tambah('sukses', pesan),
      galat: (pesan: string) => tambah('galat', pesan),
      info: (pesan: string) => tambah('info', pesan),
      tutup,
    }),
    [tambah, tutup],
  )

  return (
    <ToastContext.Provider value={nilai}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
      >
        {daftar.map((item) => {
          const { kelas, Ikon } = gayaNada[item.nada]
          return (
            <div
              key={item.id}
              role="status"
              className={`animasi-masuk pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-xl ${kelas}`}
            >
              <Ikon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <p className="flex-1 text-sm">{item.pesan}</p>
              <button
                type="button"
                onClick={() => tutup(item.id)}
                aria-label="Tutup notifikasi"
                className="-m-1 rounded p-1 opacity-60 transition-opacity hover:opacity-100"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const konteks = useContext(ToastContext)
  if (!konteks) {
    throw new Error('useToast harus dipakai di dalam <ToastProvider>.')
  }
  return konteks
}

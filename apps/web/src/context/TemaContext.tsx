import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type Tema = 'terang' | 'gelap'

export interface TemaContextValue {
  tema: Tema
  gantiTema: () => void
  aturTema: (tema: Tema) => void
}

const KUNCI_SIMPAN = 'sitelur-tema'
const TemaContext = createContext<TemaContextValue | null>(null)

function temaAwal(): Tema {
  try {
    const tersimpan = localStorage.getItem(KUNCI_SIMPAN)
    if (tersimpan === 'gelap' || tersimpan === 'terang') return tersimpan
  } catch {
    // localStorage bisa diblokir pada mode privat; abaikan.
  }
  return 'terang'
}

export function TemaProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(temaAwal)

  useEffect(() => {
    document.documentElement.setAttribute('data-tema', tema)
    try {
      localStorage.setItem(KUNCI_SIMPAN, tema)
    } catch {
      // Abaikan kegagalan penyimpanan.
    }
  }, [tema])

  const aturTema = useCallback((nilai: Tema) => setTema(nilai), [])
  const gantiTema = useCallback(() => setTema((sebelumnya) => (sebelumnya === 'gelap' ? 'terang' : 'gelap')), [])

  const nilai = useMemo<TemaContextValue>(
    () => ({ tema, gantiTema, aturTema }),
    [tema, gantiTema, aturTema],
  )

  return <TemaContext.Provider value={nilai}>{children}</TemaContext.Provider>
}

export function useTema(): TemaContextValue {
  const konteks = useContext(TemaContext)
  if (!konteks) {
    throw new Error('useTema harus dipakai di dalam <TemaProvider>.')
  }
  return konteks
}

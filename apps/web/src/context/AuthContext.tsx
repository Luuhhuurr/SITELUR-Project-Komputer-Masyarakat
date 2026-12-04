import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api, ApiRequestError, getToken, setToken } from '@/lib/api'
import { daftarkanPenangananTidakTerautentikasi } from '@/lib/session'
import type { Peran, ProfilPengguna } from '@/types/api'

export type StatusAutentikasi = 'memuat' | 'masuk' | 'belum'

export interface AuthContextValue {
  pengguna: ProfilPengguna | null
  status: StatusAutentikasi
  masuk: (username: string, kataSandi: string) => Promise<ProfilPengguna>
  keluar: () => void
  /** True bila peran pengguna termasuk salah satu dari `peran`. */
  punyaPeran: (...peran: Peran[]) => boolean
  /** True bila pengguna sudah login (peran apa pun). */
  sudahMasuk: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pengguna, setPengguna] = useState<ProfilPengguna | null>(null)
  const [status, setStatus] = useState<StatusAutentikasi>('memuat')
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const keluar = useCallback(() => {
    setToken(null)
    setPengguna(null)
    setStatus('belum')
    queryClient.clear()
    navigate('/masuk', { replace: true })
  }, [navigate, queryClient])

  // Pulihkan sesi dari token yang tersimpan di localStorage.
  useEffect(() => {
    let dibatalkan = false

    const pulihkan = async (): Promise<void> => {
      if (!getToken()) {
        if (!dibatalkan) setStatus('belum')
        return
      }
      try {
        const profil = await api.get<ProfilPengguna>('/auth/me')
        if (dibatalkan) return
        setPengguna(profil)
        setStatus('masuk')
      } catch (galat) {
        if (dibatalkan) return
        if (galat instanceof ApiRequestError && galat.status === 401) {
          setToken(null)
        }
        setStatus('belum')
      }
    }

    void pulihkan()
    return () => {
      dibatalkan = true
    }
  }, [])

  // Token ditolak server (401) pada permintaan mana pun -> keluar otomatis.
  useEffect(() => daftarkanPenangananTidakTerautentikasi(keluar), [keluar])

  const masuk = useCallback(
    async (username: string, kataSandi: string): Promise<ProfilPengguna> => {
      const hasil = await api.post<{
        token: string
        token_type: 'bearer'
        expires_in: number
        user: ProfilPengguna
      }>('/auth/login', { username, kata_sandi: kataSandi })

      setToken(hasil.token)
      setPengguna(hasil.user)
      setStatus('masuk')
      queryClient.clear()
      return hasil.user
    },
    [queryClient],
  )

  const punyaPeran = useCallback(
    (...peran: Peran[]): boolean => {
      if (!pengguna) return false
      return peran.includes(pengguna.peran)
    },
    [pengguna],
  )

  const nilai = useMemo<AuthContextValue>(
    () => ({
      pengguna,
      status,
      masuk,
      keluar,
      punyaPeran,
      sudahMasuk: status === 'masuk' && pengguna !== null,
    }),
    [pengguna, status, masuk, keluar, punyaPeran],
  )

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const konteks = useContext(AuthContext)
  if (!konteks) {
    throw new Error('useAuth harus dipakai di dalam <AuthProvider>.')
  }
  return konteks
}

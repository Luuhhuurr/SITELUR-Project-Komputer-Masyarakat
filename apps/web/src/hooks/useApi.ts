import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query'
import { ApiRequestError } from '@/lib/api'
import { jalankanPenangananTidakTerautentikasi } from '@/lib/session'

/** Ubah galat apa pun menjadi pesan Bahasa Indonesia yang aman ditampilkan. */
export function pesanGalat(galat: unknown): string {
  if (galat instanceof ApiRequestError) return galat.message
  if (galat instanceof Error) return galat.message
  return 'Terjadi kesalahan yang tidak diketahui. Silakan coba lagi.'
}

/** Ambil pesan galat per-field dari `ApiRequestError.detail`. */
export function galatField(galat: unknown, field: string): string | undefined {
  if (!(galat instanceof ApiRequestError)) return undefined
  const daftar = galat.fieldErrors[field]
  return daftar && daftar.length > 0 ? daftar[0] : undefined
}

/** Galat 4xx (kecuali 408/429) tidak perlu dicoba ulang. */
function bolehDicobaUlang(galat: unknown): boolean {
  if (galat instanceof ApiRequestError) {
    if (galat.status === 408 || galat.status === 429) return true
    return galat.status < 400
  }
  return true
}

export interface OpsiApiQuery<T> extends Omit<UseQueryOptions<T, unknown, T, QueryKey>, 'queryKey' | 'queryFn'> {
  queryKey: QueryKey
  queryFn: () => Promise<T>
}

/**
 * Pembungkus `useQuery` untuk pemanggilan API:
 * - galat 401 memicu proses keluar otomatis,
 * - galat klien (4xx) tidak diulang berkali-kali.
 */
export function useApiQuery<T>({ queryKey, queryFn, ...sisa }: OpsiApiQuery<T>) {
  return useQuery<T, unknown, T, QueryKey>({
    queryKey,
    queryFn: async () => {
      try {
        return await queryFn()
      } catch (galat) {
        if (galat instanceof ApiRequestError && galat.status === 401) {
          jalankanPenangananTidakTerautentikasi()
        }
        throw galat
      }
    },
    retry: (jumlah, galat) => (jumlah < 2 && bolehDicobaUlang(galat)),
    ...sisa,
  })
}

export interface OpsiApiMutation<TVariabel, TData> extends UseMutationOptions<TData, unknown, TVariabel> {
  /** Query key yang perlu di-invalidasi setelah mutasi berhasil. */
  invalidasi?: QueryKey[]
}

/**
 * Pembungkus `useMutation` yang otomatis meng-invalidasi cache query terkait
 * dan memproses 401 secara seragam.
 */
export function useApiMutation<TVariabel, TData = unknown>({
  fn,
  invalidasi = [],
  onSuccess,
  onError,
  ...sisa
}: { fn: (variabel: TVariabel) => Promise<TData> } & OpsiApiMutation<TVariabel, TData>) {
  const queryClient = useQueryClient()

  return useMutation<TData, unknown, TVariabel>({
    ...sisa,
    mutationFn: async (variabel) => {
      try {
        return await fn(variabel)
      } catch (galat) {
        if (galat instanceof ApiRequestError && galat.status === 401) {
          jalankanPenangananTidakTerautentikasi()
        }
        throw galat
      }
    },
    onSuccess: async (...args) => {
      for (const key of invalidasi) {
        await queryClient.invalidateQueries({ queryKey: key })
      }
      await onSuccess?.(...args)
    },
    onError: (galat, variabel, hasilMutate, konteks) => {
      onError?.(galat, variabel, hasilMutate, konteks)
    },
  })
}

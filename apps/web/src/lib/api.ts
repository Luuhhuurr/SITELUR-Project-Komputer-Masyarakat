import type { ApiError } from '@/types/api'

const BASE_URL = (import.meta.env.VITE_API_URL ?? '/api/v1').replace(/\/$/, '')
const TOKEN_KEY = 'sitelur.token'

export class ApiRequestError extends Error {
  readonly kode: string
  readonly status: number
  readonly detail?: Record<string, string[]>

  constructor(status: number, body: ApiError) {
    super(body.pesan || 'Terjadi kesalahan pada server.')
    this.name = 'ApiRequestError'
    this.status = status
    this.kode = body.kode ?? 'KESALAHAN_SERVER'
    this.detail = body.detail
  }

  /** Pesan per-field siap tampil di bawah input form. */
  get fieldErrors(): Record<string, string[]> {
    return this.detail ?? {}
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

type Query = Record<string, string | number | boolean | undefined | null>

function buildUrl(path: string, query?: Query): string {
  const url = `${BASE_URL}${path}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value))
    }
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function parseError(response: Response): Promise<never> {
  let body: ApiError = { kode: 'KESALAHAN_SERVER', pesan: `Permintaan gagal (${response.status}).` }
  try {
    const parsed = await response.json()
    if (parsed && typeof parsed === 'object') {
      body = { ...body, ...(parsed as ApiError) }
    }
  } catch {
    // Respons bukan JSON (mis. proxy error) — pakai pesan bawaan.
  }
  throw new ApiRequestError(response.status, body)
}

async function request<T>(method: string, path: string, options?: { body?: unknown; query?: Query }): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (options?.body !== undefined) headers['Content-Type'] = 'application/json'

  const response = await fetch(buildUrl(path, options?.query), {
    method,
    headers,
    body: options?.body === undefined ? undefined : JSON.stringify(options.body),
  })

  if (!response.ok) return parseError(response)
  if (response.status === 204) return undefined as T

  const payload = await response.json()
  return (payload?.data ?? payload) as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown, query?: Query) => request<T>('POST', path, { body, query }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  delete: <T>(path: string) => request<T>('DELETE', path),
}

export interface Paginasi<T> {
  data: T[]
  meta: { total: number; halaman: number; per_halaman: number }
}

/** Ambil daftar beserta metadata paginasi (backend membungkus dengan `meta`). */
export async function getPaginasi<T>(path: string, query?: Query): Promise<Paginasi<T>> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value))
  }
  const qs = params.toString()
  const response = await fetch(`${BASE_URL}${path}${qs ? `?${qs}` : ''}`, {
    headers: {
      Accept: 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
  })
  if (!response.ok) return parseError(response)
  const payload = await response.json()
  return { data: payload.data ?? [], meta: payload.meta ?? { total: 0, halaman: 1, per_halaman: 25 } }
}

/** Unduh file teks (CSV) dari endpoint laporan/export. */
export async function unduhTeks(path: string, query?: Query): Promise<string> {
  const response = await fetch(buildUrl(path, query), {
    headers: {
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
  })
  if (!response.ok) return parseError(response)
  return response.text()
}

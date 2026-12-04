import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { ToastProvider } from '@/hooks/useToast'
import { LoginPage } from './LoginPage'
import { ApiRequestError, api } from '@/lib/api'

vi.mock('@/lib/api', () => {
  class ApiRequestErrorMock extends Error {
    readonly kode: string
    readonly status: number
    readonly detail?: Record<string, string[]>

    constructor(status: number, body: { kode: string; pesan: string; detail?: Record<string, string[]> }) {
      super(body.pesan)
      this.name = 'ApiRequestError'
      this.status = status
      this.kode = body.kode
      this.detail = body.detail
    }

    get fieldErrors(): Record<string, string[]> {
      return this.detail ?? {}
    }
  }

  return {
    ApiRequestError: ApiRequestErrorMock,
    api: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
    getToken: vi.fn(() => null),
    setToken: vi.fn(),
    getPaginasi: vi.fn(),
    unduhTeks: vi.fn(),
  }
})

const apiMock = vi.mocked(api)

function renderLogin() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/masuk']}>
        <AuthProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('menampilkan formulir masuk dengan label Bahasa Indonesia', () => {
    renderLogin()
    expect(screen.getByRole('heading', { name: 'Masuk ke aplikasi' })).toBeInTheDocument()
    expect(screen.getByLabelText('Nama pengguna')).toBeInTheDocument()
    expect(screen.getByLabelText('Kata sandi')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Masuk' })).toBeInTheDocument()
  })

  it('menampilkan galat validasi bila kolom kosong diisi', async () => {
    renderLogin()
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(await screen.findByText('Nama pengguna wajib diisi.')).toBeInTheDocument()
    expect(apiMock.post).not.toHaveBeenCalled()
  })

  it('mengirim kredensial ke endpoint login', async () => {
    apiMock.post.mockResolvedValueOnce({
      token: 'token-uji',
      token_type: 'bearer',
      expires_in: 28800,
      user: { id: 3, username: 'petugas', nama_pengguna: 'Petugas ABK', peran: 'petugas' },
    } as never)

    renderLogin()

    fireEvent.change(screen.getByLabelText('Nama pengguna'), { target: { value: 'petugas' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'rahasia123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    await waitFor(() => {
      expect(apiMock.post).toHaveBeenCalledWith('/auth/login', {
        username: 'petugas',
        kata_sandi: 'rahasia123',
      })
    })
  })

  it('menampilkan pesan galat dari server saat login ditolak', async () => {
    apiMock.post.mockRejectedValueOnce(
      new ApiRequestError(401, {
        kode: 'TIDAK_TERAUTENTIKASI',
        pesan: 'Nama pengguna atau kata sandi salah.',
      }),
    )

    renderLogin()

    fireEvent.change(screen.getByLabelText('Nama pengguna'), { target: { value: 'petugas' } })
    fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'salah' } })
    fireEvent.click(screen.getByRole('button', { name: 'Masuk' }))

    expect(await screen.findByText('Nama pengguna atau kata sandi salah.')).toBeInTheDocument()
  })
})

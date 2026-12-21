import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AnalitikPage } from './AnalitikPage'
import { api } from '@/lib/api'
import type { InsightAnalitik } from '@/types/api'

vi.mock('@/lib/api', () => ({
  ApiRequestError: class extends Error {},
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
}))

const apiMock = vi.mocked(api)

// Recharts memakai ResizeObserver yang tidak tersedia di jsdom.
vi.mock('@/components/charts/TrenProduksiChart', () => ({
  TrenProduksiChart: () => <div data-testid="grafik-tren" />,
}))

const CONTOH: InsightAnalitik = {
  periode: {
    dari: '2026-11-20',
    sampai: '2026-12-19',
    total_hari: 30,
    hari_tercatat: 28,
  },
  produksi: {
    total_butir: 12000,
    total_kg: 780.5,
    rata_butir_harian: 428.57,
    rata_kg_harian: 27.88,
    perubahan_pct: 12.5,
    arah_tren: 'naik',
    titik: [
      { tanggal: '2026-12-18', butir: 420, kg: 27.2, rata_berjalan_7: 410.5 },
      { tanggal: '2026-12-19', butir: 450, kg: 29.1, rata_berjalan_7: 415.2 },
    ],
  },
  stok: {
    saldo_kg: 120.5,
    kg_masuk_harian: 27.88,
    kg_keluar_harian: 25.4,
    hari_pasok: 48.2,
    perkiraan_habis_pada: '2027-02-05',
    status: 'aman',
  },
  anomali: [
    {
      tanggal: '2026-12-10',
      jenis: 'produksi_di_bawah_normal',
      nilai: 40,
      deviasi: -4.2,
      keterangan: 'Produksi 40 butir menyimpang jauh dari median harian.',
      kg: 2.5,
    },
  ],
  kelengkapan: {
    persentase: 93.33,
    hari_tercatat: 28,
    total_hari: 30,
    hari_kosong: ['2026-11-25', '2026-11-26'],
  },
  kesehatan: {
    skor: 82.4,
    mutu: 'baik',
    komponen: [
      {
        nama: 'Tren produksi',
        skor: 100,
        bobot: 0.35,
        catatan: 'Rata-rata harian 428.57 butir, berubah +12.5% dari periode sebelumnya.',
      },
      {
        nama: 'Kecukupan stok',
        skor: 100,
        bobot: 0.3,
        catatan: 'Stok diperkirakan cukup 48 hari lagi.',
      },
    ],
  },
}

function renderHalaman() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/analitik']}>
        <AnalitikPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AnalitikPage', () => {
  it('meminta insight analitik untuk rentang default 30 hari terakhir', async () => {
    apiMock.get.mockResolvedValue(CONTOH)

    renderHalaman()

    await waitFor(() => {
      expect(apiMock.get).toHaveBeenCalledWith(
        '/analitik/insight',
        expect.objectContaining({ dari: expect.any(String), sampai: expect.any(String) }),
      )
    })
  })

  it('menampilkan skor kesehatan, arah tren, dan status stok', async () => {
    apiMock.get.mockResolvedValue(CONTOH)

    renderHalaman()

    await waitFor(() => {
      expect(screen.getByText('82,4')).toBeInTheDocument()
    })

    expect(screen.getByText('Naik')).toBeInTheDocument()
    expect(screen.getAllByText('Aman').length).toBeGreaterThan(0)
    expect(screen.getByText('Kecukupan stok')).toBeInTheDocument()
    expect(screen.getByText('93,3%')).toBeInTheDocument()
  })

  it('menampilkan daftar anomali produksi', async () => {
    apiMock.get.mockResolvedValue(CONTOH)

    renderHalaman()

    await waitFor(() => {
      expect(screen.getByText('Di bawah normal')).toBeInTheDocument()
    })

    expect(screen.getByText('Anomali Produksi')).toBeInTheDocument()
  })
})

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Banknote,
  Egg,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
  ClipboardCheck,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useApiQuery } from '@/hooks/useApi'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { StatCard } from '@/components/ui/StatCard'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { Button } from '@/components/ui/Button'
import { ProduksiChart } from '@/components/charts/ProduksiChart'
import { OmzetChart } from '@/components/charts/OmzetChart'
import {
  formatAngka,
  formatKg,
  formatPersen,
  formatRupiah,
  formatTanggal,
  hariIni,
  tambahHari,
} from '@/lib/format'
import type {
  LaporanKelengkapan,
  LaporanOmzet,
  RingkasanDashboard,
  TitikProduksiGrafik,
} from '@/types/api'

export function DashboardPage() {
  const [rentang, setRentang] = useState<7 | 30 | 90>(30)

  const akhir = hariIni()
  const awal = tambahHari(akhir, -(rentang - 1))

  const ringkasan = useApiQuery<RingkasanDashboard>({
    queryKey: ['dashboard', 'ringkasan'],
    queryFn: () => api.get<RingkasanDashboard>('/dashboard/ringkasan'),
  })

  const grafik = useApiQuery<TitikProduksiGrafik[]>({
    queryKey: ['dashboard', 'produksi-grafik', rentang],
    queryFn: () =>
      api.get<TitikProduksiGrafik[]>('/dashboard/produksi-grafik', { rentang }),
  })

  const omzet = useApiQuery<LaporanOmzet>({
    queryKey: ['penjualan', 'omzet', 'dashboard', rentang],
    queryFn: () =>
      api.get<LaporanOmzet>('/penjualan/omzet', { dari: awal, sampai: akhir }),
  })

  const kelengkapan = useApiQuery<LaporanKelengkapan>({
    queryKey: ['laporan', 'kelengkapan', rentang],
    queryFn: () =>
      api.get<LaporanKelengkapan>('/laporan/kelengkapan', { dari: awal, sampai: akhir }),
    retry: false,
  })

  const data = ringkasan.data
  const hariKosong = useMemo(() => kelengkapan.data?.hari_kosong ?? [], [kelengkapan.data])

  return (
    <div>
      <JudulHalaman
        judul="Dasbor"
        deskripsi="Ringkasan kondisi operasional BUMDes Telgawah pada periode berjalan."
        aksi={
          <Button
            varian="outline"
            ukuran="sm"
            memuat={ringkasan.isFetching}
            onClick={() => {
              void ringkasan.refetch()
              void grafik.refetch()
              void omzet.refetch()
              void kelengkapan.refetch()
            }}
          >
            <ClipboardCheck className="size-4" aria-hidden="true" />
            Muat ulang
          </Button>
        }
      />

      {ringkasan.isError ? (
        <Alert nada="bahaya" judul="Gagal memuat ringkasan" className="mb-6">
          {ringkasan.error instanceof Error ? ringkasan.error.message : 'Terjadi kesalahan.'}
        </Alert>
      ) : null}

      {/* Kartu statistik */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data ? (
          <>
            <StatCard
              label="Populasi ayam"
              nilai={`${formatAngka(data.populasi_ayam)} ekor`}
              keterangan={
                data.populasi_tanggal ? `Per ${formatTanggal(data.populasi_tanggal)}` : undefined
              }
              ikon={<Users className="size-5" aria-hidden="true" />}
              nada="brand"
            />
            <StatCard
              label="Produksi 30 hari"
              nilai={`${formatAngka(data.produksi_30_hari.butir)} butir`}
              keterangan={`${formatKg(data.produksi_30_hari.kg)} · ${data.produksi_30_hari.hari_tercatat} hari tercatat`}
              ikon={<Egg className="size-5" aria-hidden="true" />}
              nada="brand"
            />
            <StatCard
              label="Produktivitas"
              nilai={formatPersen(data.produktivitas_pct, 2)}
              keterangan="Butir per ayam per hari"
              ikon={<TrendingUp className="size-5" aria-hidden="true" />}
              nada="aksen"
            />
            <StatCard
              label="Stok telur"
              nilai={formatKg(data.stok_kg)}
              keterangan="Saldo sistem terkini"
              ikon={<Package className="size-5" aria-hidden="true" />}
              nada="brand"
            />
            <StatCard
              label="Omzet 30 hari"
              nilai={formatRupiah(data.omzet_30_hari)}
              keterangan={`Bulan ini ${formatRupiah(data.omzet_bulan_ini)}`}
              ikon={<Banknote className="size-5" aria-hidden="true" />}
              nada="aksen"
            />
            <StatCard
              label="Pesanan menunggu"
              nilai={formatAngka(data.pesanan_menunggu)}
              keterangan="Perlu direalisasikan"
              ikon={<ShoppingCart className="size-5" aria-hidden="true" />}
              nada={data.pesanan_menunggu > 0 ? 'bahaya' : 'netral'}
            />
            <StatCard
              label="Koreksi menunggu"
              nilai={formatAngka(data.koreksi_menunggu)}
              keterangan="Perlu persetujuan pengurus"
              ikon={<AlertTriangle className="size-5" aria-hidden="true" />}
              nada={data.koreksi_menunggu > 0 ? 'bahaya' : 'netral'}
            />
            <StatCard
              label="Kelengkapan pencatatan"
              nilai={
                kelengkapan.data
                  ? formatPersen(kelengkapan.data.persentase, 1)
                  : kelengkapan.isLoading
                    ? '…'
                    : '—'
              }
              keterangan={`${kelengkapan.data?.hari_tercatat ?? 0} dari ${kelengkapan.data?.total_hari ?? 0} hari`}
              ikon={<ClipboardCheck className="size-5" aria-hidden="true" />}
              nada="netral"
            />
          </>
        ) : (
          Array.from({ length: 8 }).map((_, i) => (
            <StatCard key={i} label="Memuat" nilai="…" />
          ))
        )}
      </div>

      {/* Peringatan */}
      {data && (data.pesanan_menunggu > 0 || data.koreksi_menunggu > 0 || hariKosong.length > 0) ? (
        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          {hariKosong.length > 0 ? (
            <Alert nada="peringatan" judul="Ada hari tanpa pencatatan produksi">
              {hariKosong.length} hari belum memiliki catatan produksi pada rentang {rentang} hari
              terakhir.
            </Alert>
          ) : null}
          {data.koreksi_menunggu > 0 ? (
            <Alert nada="bahaya" judul="Koreksi stok menunggu persetujuan">
              Terdapat {data.koreksi_menunggu} usulan koreksi yang belum diproses pengurus.{' '}
              <Link to="/persediaan" className="font-medium underline">
                Buka persediaan
              </Link>
            </Alert>
          ) : null}
          {data.pesanan_menunggu > 0 ? (
            <Alert nada="info" judul="Pesanan menunggu realisasi">
              Terdapat {data.pesanan_menunggu} pesanan yang belum diserahkan.{' '}
              <Link to="/penjualan" className="font-medium underline">
                Buka penjualan
              </Link>
            </Alert>
          ) : null}
        </div>
      ) : null}

      {/* Grafik */}
      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card
          judul="Grafik produksi"
          deskripsi="Jumlah butir dan produktivitas harian"
          aksi={
            <div className="flex gap-1" role="group" aria-label="Rentang grafik produksi">
              {([7, 30, 90] as const).map((nilai) => (
                <button
                  key={nilai}
                  type="button"
                  onClick={() => setRentang(nilai)}
                  aria-pressed={rentang === nilai}
                  className={
                    rentang === nilai
                      ? 'rounded-lg bg-brand-700 px-2.5 py-1 text-xs font-medium text-white'
                      : 'rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100'
                  }
                >
                  {nilai} hari
                </button>
              ))}
            </div>
          }
        >
          {grafik.isLoading ? (
            <div className="flex h-[280px] items-center justify-center">
              <Spinner label="Memuat grafik produksi" />
            </div>
          ) : (
            <ProduksiChart data={grafik.data ?? []} />
          )}
        </Card>

        <Card judul="Grafik omzet" deskripsi="Omzet harian dan berat telur terjual">
          {omzet.isLoading ? (
            <div className="flex h-[280px] items-center justify-center">
              <Spinner label="Memuat grafik omzet" />
            </div>
          ) : (
            <OmzetChart data={omzet.data?.harian ?? []} sumber="harian" />
          )}
        </Card>
      </div>
    </div>
  )
}

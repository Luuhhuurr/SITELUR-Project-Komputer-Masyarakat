import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CalendarDays,
  ClipboardCheck,
  Egg,
  Package,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useApiQuery } from '@/hooks/useApi'
import { useAuth } from '@/context/AuthContext'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { StatCard } from '@/components/ui/StatCard'
import { Card, CardSkeleton } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ProgressBar } from '@/components/ui/ProgressBar'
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

const RENTANG_PILIHAN = [7, 30, 90] as const

function sapa(): string {
  const jam = new Date().getHours()
  if (jam < 11) return 'Selamat pagi'
  if (jam < 15) return 'Selamat siang'
  if (jam < 18) return 'Selamat sore'
  return 'Selamat malam'
}

export function DashboardPage() {
  const { pengguna } = useAuth()
  const [rentang, setRentang] = useState<7 | 30 | 90>(30)
  const [titikTerpilih, setTitikTerpilih] = useState<TitikProduksiGrafik | null>(null)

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
  const sparkProduksi = useMemo(
    () => (grafik.data ?? []).slice(-10).map((titik) => titik.butir),
    [grafik.data],
  )
  const sparkOmzet = useMemo(
    () => (omzet.data?.harian ?? []).slice(-10).map((titik) => titik.omzet),
    [omzet.data],
  )

  const perluPerhatian = Boolean(
    data && (data.pesanan_menunggu > 0 || data.koreksi_menunggu > 0 || hariKosong.length > 0),
  )
  const muatUlang = () => {
    setTitikTerpilih(null)
    void ringkasan.refetch()
    void grafik.refetch()
    void omzet.refetch()
    void kelengkapan.refetch()
  }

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
            onClick={muatUlang}
          >
            <ClipboardCheck className="size-4" aria-hidden="true" />
            Muat ulang
          </Button>
        }
      />

      {/* Hero operasional dengan ilustrasi dari Doory */}
      <section className="pita-hero relative mb-6 overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-brand-900/15 sm:p-8">
        <div className="relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ffffff]/25 bg-[#ffffff]/10 px-3 py-1 text-xs font-semibold teks-putih backdrop-blur-sm">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              {formatTanggal(hariIni())}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold teks-putih backdrop-blur-sm ${
                perluPerhatian ? 'border-[#fcd34d]/60 bg-[#f59e0b]/25' : 'border-[#6ee7b7]/50 bg-[#34d399]/20'
              }`}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              {perluPerhatian ? 'Ada yang perlu ditindaklanjuti' : 'Operasional berjalan lancar'}
            </span>
          </div>

          <h2 className="mt-4 text-2xl font-bold tracking-tight teks-putih sm:text-3xl">
            {sapa()}, <span className="whitespace-nowrap">{pengguna?.nama_pengguna ?? 'Pengurus'} 👋</span>
          </h2>
          <p className="teks-putih-lembut mt-2 max-w-xl text-sm leading-relaxed">
            Pantau produksi, ketersediaan stok, dan omzet penjualan Telgawah dalam satu layar.
            Semua perubahan tercatat otomatis pada jejak audit.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/produksi"
              className="inline-flex items-center gap-2 rounded-xl permukaan-terang px-4 py-2 text-sm font-semibold text-brand-800 shadow-sm transition-all hover:-translate-y-0.5 hover:bg-brand-50"
            >
              <Egg className="size-4" aria-hidden="true" />
              Catat produksi
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              to="/persediaan"
              className="inline-flex items-center gap-2 rounded-xl border border-[#ffffff]/30 bg-[#ffffff]/10 px-4 py-2 text-sm font-semibold teks-putih backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-[#ffffff]/20"
            >
              <Package className="size-4" aria-hidden="true" />
              Cek persediaan
            </Link>
            <Link
              to="/analitik"
              className="inline-flex items-center gap-2 rounded-xl border border-[#ffffff]/30 bg-[#ffffff]/10 px-4 py-2 text-sm font-semibold teks-putih backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:bg-[#ffffff]/20"
            >
              <TrendingUp className="size-4" aria-hidden="true" />
              Lihat analitik
            </Link>
          </div>
        </div>

        <img
          src="/sitelur-hero-art.png"
          alt="Ilustrasi telur di dalam sarang dengan daun hijau"
          className="pointer-events-none absolute -bottom-8 -right-10 hidden w-80 opacity-95 drop-shadow-2xl lg:block xl:w-96"
        />
      </section>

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
              sparkline={sparkProduksi}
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
              sparkline={sparkOmzet}
            />
            <StatCard
              label="Pesanan menunggu"
              nilai={formatAngka(data.pesanan_menunggu)}
              keterangan="Perlu direalisasikan"
              ikon={<ShoppingCart className="size-5" aria-hidden="true" />}
              nada={data.pesanan_menunggu > 0 ? 'bahaya' : 'netral'}
              tren={data.pesanan_menunggu > 0 ? 'naik' : 'stabil'}
            />
            <StatCard
              label="Koreksi menunggu"
              nilai={formatAngka(data.koreksi_menunggu)}
              keterangan="Perlu persetujuan pengurus"
              ikon={<AlertTriangle className="size-5" aria-hidden="true" />}
              nada={data.koreksi_menunggu > 0 ? 'bahaya' : 'netral'}
              tren={data.koreksi_menunggu > 0 ? 'naik' : 'stabil'}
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
              nada={
                kelengkapan.data
                  ? kelengkapan.data.persentase >= 90
                    ? 'brand'
                    : 'bahaya'
                  : 'netral'
              }
            />
          </>
        ) : (
          Array.from({ length: 8 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))
        )}
      </div>

      {/* Peringatan */}
      {data && (data.pesanan_menunggu > 0 || data.koreksi_menunggu > 0 || hariKosong.length > 0) ? (
        <div className="mt-6 grid gap-3 lg:grid-cols-2">
          {hariKosong.length > 0 ? (
            <Alert nada="peringatan" judul="Ada hari tanpa pencatatan produksi">
              {hariKosong.length} hari belum memiliki catatan produksi pada rentang {rentang} hari
              terakhir.{' '}
              <Link to="/produksi" className="font-semibold underline underline-offset-2">
                Lengkapi sekarang
              </Link>
            </Alert>
          ) : null}
          {data.koreksi_menunggu > 0 ? (
            <Alert nada="bahaya" judul="Koreksi stok menunggu persetujuan">
              Terdapat {data.koreksi_menunggu} usulan koreksi yang belum diproses pengurus.{' '}
              <Link to="/persediaan" className="font-semibold underline underline-offset-2">
                Buka persediaan
              </Link>
            </Alert>
          ) : null}
          {data.pesanan_menunggu > 0 ? (
            <Alert nada="info" judul="Pesanan menunggu realisasi">
              Terdapat {data.pesanan_menunggu} pesanan yang belum diserahkan.{' '}
              <Link to="/penjualan" className="font-semibold underline underline-offset-2">
                Buka penjualan
              </Link>
            </Alert>
          ) : null}
        </div>
      ) : null}

      {/* Bilah kontrol rentang yang menyinkronkan grafik & kelengkapan */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 shadow-xs backdrop-blur-sm">
        <div>
          <p className="text-sm font-semibold text-slate-900">Tren {rentang} hari terakhir</p>
          <p className="text-xs text-slate-500">
            {formatTanggal(awal)} — {formatTanggal(akhir)} · klik batang grafik produksi untuk detail hari
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Rentang grafik">
          {RENTANG_PILIHAN.map((nilai) => (
            <button
              key={nilai}
              type="button"
              onClick={() => {
                setRentang(nilai)
                setTitikTerpilih(null)
              }}
              aria-pressed={rentang === nilai}
              className={
                rentang === nilai
                  ? 'rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold teks-putih shadow-sm transition-all'
                  : 'rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-brand-800'
              }
            >
              {nilai} hari
            </button>
          ))}
        </div>
      </div>

      {kelengkapan.data ? (
        <div className="teks-brandPermukaan mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-2.5 text-xs">
          <span className="font-semibold">Kelengkapan pencatatan {rentang} hari</span>
          <div className="w-32 sm:w-48">
            <ProgressBar nilai={kelengkapan.data.persentase} label="Persentase kelengkapan pencatatan" />
          </div>
          <span>{formatPersen(kelengkapan.data.persentase, 1)}</span>
          <span className="teks-brandPermukaan-redup">
            ({kelengkapan.data.hari_tercatat}/{kelengkapan.data.total_hari} hari tercatat)
          </span>
        </div>
      ) : null}

      {/* Grafik */}
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card
          judul="Grafik produksi"
          deskripsi="Jumlah butir dan produktivitas harian · klik batang untuk detail"
        >
          {grafik.isLoading ? (
            <div className="flex h-[280px] items-center justify-center">
              <div className="animasi-gelombang h-[240px] w-full rounded-xl" />
            </div>
          ) : (
            <>
              <ProduksiChart
                data={grafik.data ?? []}
                onPilihTitik={setTitikTerpilih}
                tanggalTerpilih={titikTerpilih?.tanggal}
              />
              {titikTerpilih ? (
                <div className="animasi-masuk mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-aksen-200 bg-aksen-50/70 px-4 py-3 text-xs">
                  <div>
                    <p className="font-semibold text-aksen-900">
                      Detail {formatTanggal(titikTerpilih.tanggal)}
                    </p>
                    <p className="mt-0.5 text-aksen-800">
                      {formatAngka(titikTerpilih.butir)} butir · {formatKg(titikTerpilih.kg)} · produktivitas{' '}
                      {formatPersen(titikTerpilih.produktivitas_pct, 2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTitikTerpilih(null)}
                    aria-label="Tutup detail hari"
                    className="rounded-lg p-1 text-aksen-700 hover:bg-aksen-100"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              ) : null}
            </>
          )}
        </Card>

        <Card judul="Grafik omzet" deskripsi="Omzet harian dan berat telur terjual">
          {omzet.isLoading ? (
            <div className="flex h-[280px] items-center justify-center">
              <div className="animasi-gelombang h-[240px] w-full rounded-xl" />
            </div>
          ) : (
            <OmzetChart data={omzet.data?.harian ?? []} sumber="harian" />
          )}
        </Card>
      </div>
    </div>
  )
}

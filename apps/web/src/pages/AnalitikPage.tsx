import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarRange,
  Egg,
  Minus,
  Package,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import { api } from '@/lib/api'
import { pesanGalat, useApiQuery } from '@/hooks/useApi'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { Alert } from '@/components/ui/Alert'
import { Badge, type NadaBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { DateInput } from '@/components/ui/DateInput'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Spinner } from '@/components/ui/Spinner'
import { DataTable } from '@/components/ui/Table'
import { TrenProduksiChart } from '@/components/charts/TrenProduksiChart'
import {
  formatAngka,
  formatDesimal,
  formatKg,
  formatSkor,
  formatPersen,
  formatTanggal,
  hariIni,
  tambahHari,
} from '@/lib/format'
import type { Anomali, InsightAnalitik, KomponenSkor } from '@/types/api'

/** Jumlah hari kosong yang ditampilkan penuh; sisanya diringkas. */
const BATAS_HARI_KOSONG = 10

export function AnalitikPage() {
  const akhirDefault = hariIni()
  const awalDefault = tambahHari(akhirDefault, -29)

  const [dari, setDari] = useState(awalDefault)
  const [sampai, setSampai] = useState(akhirDefault)
  const [rentang, setRentang] = useState({ dari: awalDefault, sampai: akhirDefault })

  const rentangValid = Boolean(dari) && Boolean(sampai) && dari <= sampai

  const insight = useApiQuery<InsightAnalitik>({
    queryKey: ['analitik', 'insight', rentang.dari, rentang.sampai],
    queryFn: () =>
      api.get<InsightAnalitik>('/analitik/insight', {
        dari: rentang.dari,
        sampai: rentang.sampai,
      }),
    enabled: rentangValid,
    retry: false,
  })

  const data = insight.data
  const hariKosong = useMemo(() => data?.kelengkapan.hari_kosong ?? [], [data])

  return (
    <div>
      <JudulHalaman
        judul="Analitik"
        deskripsi="Insight operasional usaha telur: tren produksi, kesehatan stok, dan mutu pencatatan."
        aksi={
          <Button
            varian="outline"
            ukuran="sm"
            memuat={insight.isFetching}
            onClick={() => void insight.refetch()}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Muat ulang
          </Button>
        }
      />

      {/* Pemilih periode */}
      <Card className="mb-5" judul="Periode Analitik">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-44">
            <DateInput
              id="analitik-dari"
              label="Dari tanggal"
              nilai={dari}
              onUbah={setDari}
              max={sampai || undefined}
            />
          </div>
          <div className="w-full sm:w-44">
            <DateInput
              id="analitik-sampai"
              label="Sampai tanggal"
              nilai={sampai}
              onUbah={setSampai}
              min={dari || undefined}
            />
          </div>
          <Button
            ukuran="sm"
            disabled={!rentangValid}
            onClick={() => setRentang({ dari, sampai })}
          >
            <CalendarRange className="size-4" aria-hidden="true" />
            Terapkan
          </Button>
          <p className="text-sm text-slate-500">
            Periode aktif: {formatTanggal(rentang.dari)} — {formatTanggal(rentang.sampai)}
          </p>
        </div>
        {!rentangValid ? (
          <Alert nada="peringatan" judul="Rentang tanggal belum valid" className="mt-4">
            Tanggal awal harus lebih dulu atau sama dengan tanggal akhir.
          </Alert>
        ) : null}
      </Card>

      {insight.isError ? (
        <Alert nada="bahaya" judul="Gagal memuat insight analitik" className="mb-5">
          {pesanGalat(insight.error)}
        </Alert>
      ) : null}

      {insight.isLoading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Spinner ukuran="lg" label="Memuat insight analitik" />
        </div>
      ) : null}

      {data ? (
        <div className="space-y-4">
          <KartuKesehatan data={data} />
          <KartuTrenProduksi data={data} />
          <KartuStok data={data} />
          <KartuAnomali data={data} />
          <KartuKelengkapan data={data} hariKosong={hariKosong} />
        </div>
      ) : null}
    </div>
  )
}

/** Kartu skor kesehatan: skor gabungan, mutu, dan rincian komponen berbobot. */
function KartuKesehatan({ data }: { data: InsightAnalitik }) {
  const { skor, mutu, komponen } = data.kesehatan

  return (
    <Card
      judul="Kesehatan Usaha"
      deskripsi="Gabungan skor tren, stok, kelengkapan, dan konsistensi penjualan."
      aksi={<Badge nada={nadaMutu(mutu)}>{labelMutu(mutu)}</Badge>}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <p className="text-sm font-medium text-slate-500">Skor kesehatan</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight text-slate-900">
            {formatSkor(skor)}
            <span className="ml-1 text-lg font-normal text-slate-400">/ 100</span>
          </p>
          <ProgressBar
            className="mt-3"
            nilai={skor}
            warna={warnaSkor(mutu)}
            label={`Skor kesehatan usaha ${formatSkor(skor)} dari 100`}
          />
          <p className="mt-2 text-sm text-slate-500">
            Mutu overall: <span className="font-medium text-slate-700">{labelMutu(mutu)}</span>
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-700">Komponen skor</p>
          <ul className="mt-3 space-y-3">
            {komponen.map((item) => (
              <li key={item.nama}>
                <BarisKomponen item={item} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}

function BarisKomponen({ item }: { item: KomponenSkor }) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-slate-800">{item.nama}</p>
        <p className="text-xs text-slate-500">
          Skor {formatSkor(item.skor)} · bobot {formatPersen(item.bobot * 100, 0)}
        </p>
      </div>
      <ProgressBar
        className="mt-1.5"
        nilai={item.skor}
        warna={warnaSkorSkor(item.skor)}
        label={`Skor ${item.nama} ${formatSkor(item.skor)} dari 100`}
      />
      {item.catatan ? <p className="mt-1 text-xs text-slate-500">{item.catatan}</p> : null}
    </div>
  )
}

/** Kartu tren produksi: rata-rata harian, perubahan, arah tren, dan grafik. */
function KartuTrenProduksi({ data }: { data: InsightAnalitik }) {
  const { produksi } = data
  const tren = detailTren(produksi.arah_tren)

  return (
    <Card
      judul="Tren Produksi"
      deskripsi="Produksi harian dibanding periode sebelumnya dengan durasi yang sama."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Rata-rata harian"
          nilai={`${formatAngka(produksi.rata_butir_harian)} butir`}
          keterangan={`${formatKg(produksi.rata_kg_harian)} per hari tercatat`}
          ikon={<Egg className="size-5" aria-hidden="true" />}
          nada="brand"
        />
        <StatCard
          label="Total periode"
          nilai={`${formatAngka(produksi.total_butir)} butir`}
          keterangan={formatKg(produksi.total_kg)}
          ikon={<TrendingUp className="size-5" aria-hidden="true" />}
          nada="brand"
        />
        <StatCard
          label="Perubahan vs periode lalu"
          nilai={
            produksi.perubahan_pct === null
              ? '—'
              : `${produksi.perubahan_pct > 0 ? '+' : ''}${formatPersen(produksi.perubahan_pct, 1)}`
          }
          keterangan="Rata-rata butir harian"
          ikon={<Activity className="size-5" aria-hidden="true" />}
          nada="netral"
        />
        <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">Arah tren</p>
            <p
              className={`mt-1 flex items-center gap-1.5 text-2xl font-semibold tracking-tight ${tren.kelasTeks}`}
            >
              <tren.Ikon className="size-5" aria-hidden="true" />
              {tren.label}
            </p>
            <p className="mt-1 text-xs text-slate-500">Ambang perubahan 5%</p>
          </div>
        </div>
      </div>

      <div className="mt-5">
        <p className="mb-2 text-sm font-semibold text-slate-700">Produksi harian</p>
        <TrenProduksiChart data={produksi.titik} />
      </div>
    </Card>
  )
}

/** Kartu stok: saldo, arus harian, proyeksi habis, dan status. */
function KartuStok({ data }: { data: InsightAnalitik }) {
  const { stok } = data

  return (
    <Card judul="Kondisi Stok" deskripsi="Saldo telur saat ini dan proyeksi Coverage.">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Saldo stok"
          nilai={formatKg(stok.saldo_kg)}
          keterangan="Saldo sistem terkini"
          ikon={<Package className="size-5" aria-hidden="true" />}
          nada="brand"
        />
        <StatCard
          label="Kg masuk per hari"
          nilai={formatKg(stok.kg_masuk_harian)}
          keterangan="Rata-rata produksi per hari kalender"
          ikon={<ArrowUpRight className="size-5" aria-hidden="true" />}
          nada="aksen"
        />
        <StatCard
          label="Kg keluar per hari"
          nilai={formatKg(stok.kg_keluar_harian)}
          keterangan="Rata-rata penjualan per hari kalender"
          ikon={<ArrowDownRight className="size-5" aria-hidden="true" />}
          nada="aksen"
        />
        <StatCard
          label="Perkiraan hari pasok"
          nilai={stok.hari_pasok === null ? 'Tidak ada defisit' : `${formatDesimal(stok.hari_pasok)} hari`}
          keterangan={
            stok.perkiraan_habis_pada
              ? `Perkiraan habis ${formatTanggal(stok.perkiraan_habis_pada)}`
              : 'Produksi menutupi permintaan'
          }
          ikon={<CalendarRange className="size-5" aria-hidden="true" />}
          nada="netral"
        />
        <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">Status stok</p>
            <p className="mt-2">
              <Badge nada={nadaStatusStok(stok.status)}>{labelStatusStok(stok.status)}</Badge>
            </p>
            <p className="mt-1 text-xs text-slate-500">Ambang: 14 hari aman, 7 hari kritis</p>
          </div>
        </div>
      </div>
    </Card>
  )
}

/** Tabel anomali produksi yang menyimpang dari median harian. */
function KartuAnomali({ data }: { data: InsightAnalitik }) {
  return (
    <Card
      judul="Anomali Produksi"
      deskripsi="Hari yang volumennya menyimpang jauh dari median harian."
    >
      {data.anomali.length === 0 ? (
        <EmptyState
          judul="Tidak ada anomali"
          deskripsi="Seluruh hari pada periode ini berada dalam rentang normal."
        />
      ) : (
        <DataTable
          data={data.anomali}
          columns={kolomAnomali}
          label="Daftar anomali produksi"
          kosong={<EmptyState judul="Tidak ada anomali" />}
        />
      )}
    </Card>
  )
}

/** Panel kelengkapan pencatatan produksi beserta daftar hari kosong. */
function KartuKelengkapan({
  data,
  hariKosong,
}: {
  data: InsightAnalitik
  hariKosong: string[]
}) {
  const { kelengkapan } = data
  const sisanya = Math.max(0, hariKosong.length - BATAS_HARI_KOSONG)

  return (
    <Card
      judul="Kelengkapan Pencatatan"
      deskripsi="Ketepatan pencatatan produksi harian pada periode berjalan."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Persentase tercatat"
          nilai={formatPersen(kelengkapan.persentase, 1)}
          keterangan={`${kelengkapan.hari_tercatat} dari ${kelengkapan.total_hari} hari`}
          ikon={<Activity className="size-5" aria-hidden="true" />}
          nada={kelengkapan.persentase >= 90 ? 'brand' : 'bahaya'}
        />
        <StatCard
          label="Hari tercatat"
          nilai={`${kelengkapan.hari_tercatat} / ${kelengkapan.total_hari}`}
          keterangan="Jumlah hari dengan data produksi"
          nada="netral"
        />
        <StatCard
          label="Hari tanpa pencatatan"
          nilai={String(hariKosong.length)}
          keterangan="Perlu dilengkapi"
          ikon={<AlertTriangle className="size-5" aria-hidden="true" />}
          nada={hariKosong.length > 0 ? 'bahaya' : 'netral'}
        />
      </div>

      {hariKosong.length > 0 ? (
        <div className="mt-4">
          <p className="text-sm font-medium text-slate-700">Daftar hari kosong</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {hariKosong.slice(0, BATAS_HARI_KOSONG).map((hari) => (
              <li
                key={hari}
                className="rounded-lg bg-aksen-50 px-2.5 py-1 text-xs font-medium text-aksen-800 ring-1 ring-aksen-200"
              >
                {formatTanggal(hari)}
              </li>
            ))}
            {sisanya > 0 ? (
              <li className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                dan {sisanya} hari lain
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Pemetaan nilai backend ke tampilan
// ---------------------------------------------------------------------------

interface DetailTren {
  label: string
  Ikon: typeof TrendingUp
  kelasTeks: string
}

function detailTren(arah: string): DetailTren {
  switch (arah) {
    case 'naik':
      return {
        label: 'Naik',
        Ikon: TrendingUp,
        kelasTeks: 'text-emerald-600',
      }
    case 'turun':
      return {
        label: 'Turun',
        Ikon: ArrowDownRight,
        kelasTeks: 'text-red-600',
      }
    default:
      return {
        label: 'Stabil',
        Ikon: Minus,
        kelasTeks: 'text-slate-600',
      }
  }
}

function labelMutu(mutu: string): string {
  switch (mutu) {
    case 'baik':
      return 'Baik'
    case 'waspada':
      return 'Waspada'
    case 'kritis':
      return 'Kritis'
    default:
      return mutu
  }
}

function nadaMutu(mutu: string): NadaBadge {
  switch (mutu) {
    case 'baik':
      return 'sukses'
    case 'waspada':
      return 'peringatan'
    case 'kritis':
      return 'bahaya'
    default:
      return 'netral'
  }
}

function warnaSkor(mutu: string): 'sukses' | 'peringatan' | 'bahaya' {
  switch (mutu) {
    case 'baik':
      return 'sukses'
    case 'waspada':
      return 'peringatan'
    default:
      return 'bahaya'
  }
}

function warnaSkorSkor(skor: number): 'brand' | 'aksen' | 'bahaya' {
  if (skor >= 75) return 'brand'
  if (skor >= 50) return 'aksen'
  return 'bahaya'
}

function labelStatusStok(status: string): string {
  switch (status) {
    case 'aman':
      return 'Aman'
    case 'waspada':
      return 'Waspada'
    case 'kritis':
      return 'Kritis'
    default:
      return status
  }
}

function nadaStatusStok(status: string): NadaBadge {
  switch (status) {
    case 'aman':
      return 'sukses'
    case 'waspada':
      return 'peringatan'
    case 'kritis':
      return 'bahaya'
    default:
      return 'netral'
  }
}

function labelJenisAnomali(jenis: string): string {
  switch (jenis) {
    case 'produksi_di_atas_normal':
      return 'Di atas normal'
    case 'produksi_di_bawah_normal':
      return 'Di bawah normal'
    default:
      return jenis
  }
}

const kolomAnomali: ColumnDef<Anomali, unknown>[] = [
  {
    accessorKey: 'tanggal',
    header: 'Tanggal',
    cell: (info) => formatTanggal(info.getValue<string>()),
  },
  {
    accessorKey: 'jenis',
    header: 'Jenis',
    cell: (info) => {
      const jenis = info.getValue<string>()
      return (
        <Badge nada={jenis === 'produksi_di_atas_normal' ? 'info' : 'peringatan'}>
          {labelJenisAnomali(jenis)}
        </Badge>
      )
    },
  },
  {
    accessorKey: 'nilai',
    header: 'Nilai (butir)',
    cell: (info) => formatAngka(info.getValue<number>()),
  },
  {
    accessorKey: 'kg',
    header: 'Berat',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'deviasi',
    header: 'Deviasi',
    cell: (info) => {
      const nilai = info.getValue<number>()
      return `${nilai > 0 ? '+' : ''}${formatDesimal(nilai)} z`
    },
  },
  {
    accessorKey: 'keterangan',
    header: 'Keterangan',
    cell: (info) => info.getValue<string | null>() ?? '-',
  },
]

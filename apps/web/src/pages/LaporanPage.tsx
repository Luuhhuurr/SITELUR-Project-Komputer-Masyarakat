import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Download, Printer } from 'lucide-react'
import { api, unduhTeks } from '@/lib/api'
import { pesanGalat, useApiQuery } from '@/hooks/useApi'
import { useToast } from '@/hooks/useToast'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatCard } from '@/components/ui/StatCard'
import { Tabs, TabPanel } from '@/components/ui/Tabs'
import { TableSkeleton } from '@/components/ui/Spinner'
import { formatBulan, formatKg, formatPersen, formatRupiah, formatTanggal } from '@/lib/format'
import type {
  LaporanKelengkapan,
  LaporanPenjualan,
  LaporanProduksi,
  RekapBulananPenjualan,
  RekapBulananPersediaan,
  RekapBulananProduksi,
  RingkasanPersediaan,
} from '@/types/api'

type JenisEkspor = 'produksi' | 'persediaan' | 'penjualan'

export function LaporanPage() {
  const toast = useToast()
  const [tab, setTab] = useState('produksi')
  const [dari, setDari] = useState('')
  const [sampai, setSampai] = useState('')
  const [preset, setPreset] = useState<'bulan_ini' | 'bulan_lalu' | 'custom'>('bulan_ini')
  const [galatEkspor, setGalatEkspor] = useState<string | null>(null)
  const [memuatEkspor, setMemuatEkspor] = useState(false)

  const rentang = useMemo(() => hitungRentang(preset, dari, sampai), [preset, dari, sampai])

  const produksi = useApiQuery<LaporanProduksi>({
    queryKey: ['laporan', 'produksi', rentang.dari, rentang.sampai],
    queryFn: () =>
      api.get<LaporanProduksi>('/laporan/produksi', { dari: rentang.dari, sampai: rentang.sampai }),
    enabled: tab === 'produksi',
  })

  const persediaan = useApiQuery<RingkasanPersediaan>({
    queryKey: ['laporan', 'persediaan', rentang.dari, rentang.sampai],
    queryFn: () =>
      api.get<RingkasanPersediaan>('/laporan/persediaan', {
        dari: rentang.dari,
        sampai: rentang.sampai,
      }),
    enabled: tab === 'persediaan',
  })

  const penjualan = useApiQuery<LaporanPenjualan>({
    queryKey: ['laporan', 'penjualan', rentang.dari, rentang.sampai],
    queryFn: () =>
      api.get<LaporanPenjualan>('/laporan/penjualan', { dari: rentang.dari, sampai: rentang.sampai }),
    enabled: tab === 'penjualan',
  })

  const kelengkapan = useApiQuery<LaporanKelengkapan>({
    queryKey: ['laporan', 'kelengkapan', rentang.dari, rentang.sampai],
    queryFn: () =>
      api.get<LaporanKelengkapan>('/laporan/kelengkapan', {
        dari: rentang.dari,
        sampai: rentang.sampai,
      }),
    enabled: tab === 'kelengkapan',
    retry: false,
  })

  const ekspor = async (jenis: JenisEkspor): Promise<void> => {
    setGalatEkspor(null)
    setMemuatEkspor(true)
    try {
      const isi = await unduhTeks('/laporan/export', {
        jenis,
        dari: rentang.dari,
        sampai: rentang.sampai,
      })
      const gumpalan = new Blob([isi], { type: 'text/csv;charset=utf-8;' })
      const tautan = document.createElement('a')
      tautan.href = URL.createObjectURL(gumpalan)
      tautan.download = `laporan-${jenis}-${rentang.dari}-${rentang.sampai}.csv`
      document.body.appendChild(tautan)
      tautan.click()
      document.body.removeChild(tautan)
      URL.revokeObjectURL(tautan.href)
      toast.sukses('Berkas CSV berhasil diunduh.')
    } catch (galat) {
      setGalatEkspor(pesanGalat(galat))
    } finally {
      setMemuatEkspor(false)
    }
  }

  return (
    <div>
      <JudulHalaman
        judul="Laporan"
        deskripsi="Rekap produksi, persediaan, penjualan, dan kelengkapan pencatatan."
        aksi={
          <>
            <Button
              varian="outline"
              ukuran="sm"
              memuat={memuatEkspor}
              onClick={() => void ekspor(tab === 'persediaan' ? 'persediaan' : tab === 'penjualan' ? 'penjualan' : 'produksi')}
            >
              <Download className="size-4" aria-hidden="true" />
              Ekspor CSV
            </Button>
            <Button varian="outline" ukuran="sm" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden="true" />
              Cetak
            </Button>
          </>
        }
      />

      {/* Filter periode */}
      <Card className="mb-5" judul="Periode Laporan">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="preset-periode" className="mb-1 block text-sm font-medium text-slate-700">
              Pilihan periode
            </label>
            <select
              id="preset-periode"
              value={preset}
              onChange={(event) => setPreset(event.target.value as typeof preset)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="bulan_ini">Bulan ini</option>
              <option value="bulan_lalu">Bulan lalu</option>
              <option value="custom">Rentang khusus</option>
            </select>
          </div>
          <div>
            <label htmlFor="laporan-dari" className="mb-1 block text-sm font-medium text-slate-700">
              Dari tanggal
            </label>
            <input
              id="laporan-dari"
              type="date"
              value={dari}
              max={sampai || undefined}
              disabled={preset !== 'custom'}
              onChange={(event) => {
                setDari(event.target.value)
                setPreset('custom')
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label
              htmlFor="laporan-sampai"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Sampai tanggal
            </label>
            <input
              id="laporan-sampai"
              type="date"
              value={sampai}
              min={dari || undefined}
              disabled={preset !== 'custom'}
              onChange={(event) => {
                setSampai(event.target.value)
                setPreset('custom')
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <p className="text-sm text-slate-500">
            Periode aktif: {formatTanggal(rentang.dari)} — {formatTanggal(rentang.sampai)}
          </p>
        </div>
      </Card>

      {galatEkspor ? (
        <Alert nada="bahaya" judul="Gagal mengekspor data" className="mb-5">
          {galatEkspor}
        </Alert>
      ) : null}

      <Tabs
        aktif={tab}
        onGanti={setTab}
        items={[
          { id: 'produksi', label: 'Produksi' },
          { id: 'persediaan', label: 'Persediaan' },
          { id: 'penjualan', label: 'Penjualan & Omzet' },
          { id: 'kelengkapan', label: 'Kelengkapan' },
        ]}
      />

      {tab === 'produksi' ? (
        <TabPanel id="laporan" tabId="produksi">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total butir"
              nilai={produksi.data ? `${produksi.data.total_butir.toLocaleString('id-ID')} butir` : '…'}
            />
            <StatCard label="Total berat" nilai={produksi.data ? formatKg(produksi.data.total_kg) : '…'} />
            <StatCard
              label="Rata-rata produktivitas"
              nilai={
                produksi.data ? formatPersen(produksi.data.rata_rata_produktivitas_pct, 2) : '…'
              }
            />
            <StatCard
              label="Kelengkapan"
              nilai={
                produksi.data
                  ? `${produksi.data.hari_tercatat}/${produksi.data.total_hari} hari`
                  : '…'
              }
            />
          </div>

          <Card judul="Rekap Produksi per Bulan" className="mt-4">
            {produksi.isLoading ? (
              <TableSkeleton baris={5} kolom={6} />
            ) : (produksi.data?.per_bulan ?? []).length === 0 ? (
              <EmptyState judul="Belum ada data" deskripsi="Tidak ada produksi pada periode ini." />
            ) : (
              <DataTable
                data={produksi.data?.per_bulan ?? []}
                columns={kolomProduksi}
                label="Rekap produksi per bulan"
                kosong={<EmptyState judul="Belum ada data produksi" />}
              />
            )}
          </Card>
        </TabPanel>
      ) : null}

      {tab === 'persediaan' ? (
        <TabPanel id="laporan" tabId="persediaan">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Saldo awal" nilai={persediaan.data ? formatKg(persediaan.data.saldo_awal_kg) : '…'} />
            <StatCard label="Total masuk" nilai={persediaan.data ? formatKg(persediaan.data.total_masuk_kg) : '…'} />
            <StatCard label="Total keluar" nilai={persediaan.data ? formatKg(persediaan.data.total_keluar_kg) : '…'} />
            <StatCard label="Saldo akhir" nilai={persediaan.data ? formatKg(persediaan.data.saldo_akhir_kg) : '…'} />
          </div>

          <Card judul="Rekap Persediaan per Bulan" className="mt-4">
            {persediaan.isLoading ? (
              <TableSkeleton baris={5} kolom={5} />
            ) : (persediaan.data?.per_bulan ?? []).length === 0 ? (
              <EmptyState judul="Belum ada data" deskripsi="Tidak ada transaksi stok pada periode ini." />
            ) : (
              <DataTable
                data={persediaan.data?.per_bulan ?? []}
                columns={kolomPersediaan}
                label="Rekap persediaan per bulan"
                kosong={<EmptyState judul="Belum ada data persediaan" />}
              />
            )}
          </Card>
        </TabPanel>
      ) : null}

      {tab === 'penjualan' ? (
        <TabPanel id="laporan" tabId="penjualan">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Total omzet" nilai={penjualan.data ? formatRupiah(penjualan.data.total_omzet) : '…'} />
            <StatCard label="Total berat terjual" nilai={penjualan.data ? formatKg(penjualan.data.total_kg) : '…'} />
            <StatCard label="Jumlah transaksi" nilai={penjualan.data ? String(penjualan.data.jumlah_transaksi) : '…'} />
          </div>

          <Card judul="Rekap Penjualan per Bulan" className="mt-4">
            {penjualan.isLoading ? (
              <TableSkeleton baris={5} kolom={4} />
            ) : (penjualan.data?.per_bulan ?? []).length === 0 ? (
              <EmptyState judul="Belum ada data" deskripsi="Tidak ada penjualan pada periode ini." />
            ) : (
              <DataTable
                data={penjualan.data?.per_bulan ?? []}
                columns={kolomPenjualan}
                label="Rekap penjualan per bulan"
                kosong={<EmptyState judul="Belum ada data penjualan" />}
              />
            )}
          </Card>
        </TabPanel>
      ) : null}

      {tab === 'kelengkapan' ? (
        <TabPanel id="laporan" tabId="kelengkapan">
          <Card judul="Kelengkapan Pencatatan Produksi">
            {kelengkapan.isLoading ? (
              <TableSkeleton baris={4} kolom={3} />
            ) : kelengkapan.isError ? (
              <Alert nada="peringatan" judul="Data kelengkapan tidak dapat dimuat">
                {pesanGalat(kelengkapan.error)}
              </Alert>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <StatCard
                    label="Hari tercatat"
                    nilai={`${kelengkapan.data?.hari_tercatat ?? 0} / ${kelengkapan.data?.total_hari ?? 0}`}
                  />
                  <StatCard
                    label="Persentase kelengkapan"
                    nilai={formatPersen(kelengkapan.data?.persentase ?? 0, 2)}
                  />
                  <StatCard
                    label="Hari tanpa pencatatan"
                    nilai={String(kelengkapan.data?.hari_kosong?.length ?? 0)}
                  />
                </div>

                {(kelengkapan.data?.hari_kosong ?? []).length > 0 ? (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-slate-700">Daftar hari kosong</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {(kelengkapan.data?.hari_kosong ?? []).map((hari) => (
                        <li
                          key={hari}
                          className="rounded-lg bg-aksen-50 px-2.5 py-1 text-xs font-medium text-aksen-800 ring-1 ring-aksen-200"
                        >
                          {formatTanggal(hari)}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </Card>
        </TabPanel>
      ) : null}
    </div>
  )
}

function hitungRentang(
  preset: 'bulan_ini' | 'bulan_lalu' | 'custom',
  dari: string,
  sampai: string,
): { dari: string; sampai: string } {
  const sekarang = new Date()
  if (preset === 'bulan_ini') {
    const awal = new Date(sekarang.getFullYear(), sekarang.getMonth(), 1)
    return {
      dari: toIso(awal),
      sampai: toIso(sekarang),
    }
  }
  if (preset === 'bulan_lalu') {
    const awal = new Date(sekarang.getFullYear(), sekarang.getMonth() - 1, 1)
    const akhir = new Date(sekarang.getFullYear(), sekarang.getMonth(), 0)
    return { dari: toIso(awal), sampai: toIso(akhir) }
  }
  return { dari, sampai }
}

function toIso(tanggal: Date): string {
  const tahun = tanggal.getFullYear()
  const bulan = String(tanggal.getMonth() + 1).padStart(2, '0')
  const hari = String(tanggal.getDate()).padStart(2, '0')
  return `${tahun}-${bulan}-${hari}`
}

const kolomProduksi: ColumnDef<RekapBulananProduksi, unknown>[] = [
  {
    accessorKey: 'bulan',
    header: 'Bulan',
    cell: (info) => formatBulan(info.getValue<string>()),
  },
  {
    accessorKey: 'butir',
    header: 'Butir',
    cell: (info) => info.getValue<number>().toLocaleString('id-ID'),
  },
  {
    accessorKey: 'kg',
    header: 'Berat',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'rusak_kg',
    header: 'Rusak',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'rata_produktivitas_pct',
    header: 'Produktivitas',
    cell: (info) => formatPersen(info.getValue<number>(), 2),
  },
  {
    accessorKey: 'hari_tercatat',
    header: 'Hari Tercatat',
    cell: (info) => String(info.getValue<number>()),
  },
]

const kolomPersediaan: ColumnDef<RekapBulananPersediaan, unknown>[] = [
  {
    accessorKey: 'bulan',
    header: 'Bulan',
    cell: (info) => formatBulan(info.getValue<string>()),
  },
  {
    accessorKey: 'masuk_kg',
    header: 'Masuk',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'keluar_kg',
    header: 'Keluar',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'koreksi_kg',
    header: 'Koreksi',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'saldo_akhir_kg',
    header: 'Saldo Akhir',
    cell: (info) => formatKg(info.getValue<number>()),
  },
]

const kolomPenjualan: ColumnDef<RekapBulananPenjualan, unknown>[] = [
  {
    accessorKey: 'bulan',
    header: 'Bulan',
    cell: (info) => formatBulan(info.getValue<string>()),
  },
  {
    accessorKey: 'omzet',
    header: 'Omzet',
    cell: (info) => formatRupiah(info.getValue<number>()),
  },
  {
    accessorKey: 'kg',
    header: 'Berat',
    cell: (info) => formatKg(info.getValue<number>()),
  },
  {
    accessorKey: 'transaksi',
    header: 'Transaksi',
    cell: (info) => String(info.getValue<number>()),
  },
]

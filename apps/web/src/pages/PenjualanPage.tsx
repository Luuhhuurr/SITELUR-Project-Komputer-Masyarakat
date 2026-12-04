import { useMemo, useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { ColumnDef } from '@tanstack/react-table'
import { Banknote, PackageCheck, ShoppingCart, Plus } from 'lucide-react'
import { ApiRequestError, api, getPaginasi, type Paginasi } from '@/lib/api'
import { pesanGalat, useApiMutation, useApiQuery } from '@/hooks/useApi'
import { useToast } from '@/hooks/useToast'
import { useDebounce } from '@/hooks/useDebounce'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Badge, labelStatusPesanan, nadaStatusPesanan } from '@/components/ui/Badge'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatCard } from '@/components/ui/StatCard'
import { Tabs, TabPanel } from '@/components/ui/Tabs'
import { TableSkeleton } from '@/components/ui/Spinner'
import { FormField } from '@/components/forms/FormField'
import { NumberField } from '@/components/forms/NumberField'
import { DateField } from '@/components/forms/DateField'
import { TextField } from '@/components/forms/TextField'
import { SelectField } from '@/components/forms/SelectField'
import { formatKg, formatRupiah, formatTanggal, hariIni } from '@/lib/format'
import type { LaporanOmzet, Pesanan, Penjualan, RingkasanStok } from '@/types/api'

const skemaPesanan = z.object({
  tanggal_pesanan: z
    .string()
    .min(1, 'Tanggal pesanan wajib diisi.')
    .refine((nilai) => nilai <= hariIni(), 'Tanggal tidak boleh melebihi hari ini.'),
  tanggal_perkiraan: z.string().optional(),
  pelanggan_kode: z.string().max(20, 'Kode pelanggan maksimal 20 karakter.').optional(),
  berat_pesanan_kg: z
    .number({ invalid_type_error: 'Berat pesanan harus berupa angka.' })
    .positive('Berat pesanan harus lebih dari 0.')
    .max(99_999.999, 'Nilai di luar batas wajar.'),
  harga_per_kg: z
    .number({ invalid_type_error: 'Harga per kg harus berupa angka.' })
    .positive('Harga per kg harus lebih dari 0.')
    .max(1_000_000_000, 'Nilai di luar batas wajar.'),
  status: z.enum(['draft', 'menunggu']),
  catatan: z.string().max(500, 'Catatan maksimal 500 karakter.').optional(),
})

const skemaRealisasi = z
  .object({
    pesanan_id: z.coerce
      .number({ invalid_type_error: 'Pilih pesanan terlebih dahulu.' })
      .int('Pesanan tidak valid.')
      .min(1, 'Pilih pesanan terlebih dahulu.'),
    tanggal: z
      .string()
      .min(1, 'Tanggal wajib diisi.')
      .refine((nilai) => nilai <= hariIni(), 'Tanggal tidak boleh melebihi hari ini.'),
    berat_diserahkan_kg: z
      .number({ invalid_type_error: 'Berat diserahkan harus berupa angka.' })
      .positive('Berat diserahkan harus lebih dari 0.')
      .max(99_999.999, 'Nilai di luar batas wajar.'),
    harga_per_kg: z
      .number({ invalid_type_error: 'Harga per kg harus berupa angka.' })
      .positive('Harga per kg harus lebih dari 0.')
      .max(1_000_000_000, 'Nilai di luar batas wajar.'),
    catatan: z.string().max(500, 'Catatan maksimal 500 karakter.').optional(),
  })
  .refine((data) => data.pesanan_id > 0, {
    message: 'Pilih pesanan terlebih dahulu.',
    path: ['pesanan_id'],
  })

type DataPesanan = z.infer<typeof skemaPesanan>
type DataRealisasi = z.infer<typeof skemaRealisasi>

export function PenjualanPage() {
  const toast = useToast()

  const [tab, setTab] = useState('pesanan')
  const [statusFilter, setStatusFilter] = useState('')
  const [halaman, setHalaman] = useState(1)
  const [halamanPenjualan, setHalamanPenjualan] = useState(1)
  const [pencarian, setPencarian] = useState('')
  const pencarianTertunda = useDebounce(pencarian, 300)
  const [galatServer, setGalatServer] = useState<string | null>(null)
  const [galatKonflik, setGalatKonflik] = useState<string | null>(null)

  const pesanan = useApiQuery<Paginasi<Pesanan>>({
    queryKey: ['pesanan', { status: statusFilter, halaman }],
    queryFn: () =>
      getPaginasi<Pesanan>('/pesanan', {
        status: statusFilter || undefined,
        halaman,
        per_halaman: 25,
      }),
  })

  const penjualan = useApiQuery<Paginasi<Penjualan>>({
    queryKey: ['penjualan', { halaman: halamanPenjualan }],
    queryFn: () =>
      getPaginasi<Penjualan>('/penjualan', { halaman: halamanPenjualan, per_halaman: 25 }),
  })

  const omzet = useApiQuery<LaporanOmzet>({
    queryKey: ['penjualan', 'omzet'],
    queryFn: () => api.get<LaporanOmzet>('/penjualan/omzet'),
  })

  const stok = useApiQuery<RingkasanStok>({
    queryKey: ['persediaan', 'stok'],
    queryFn: () => api.get<RingkasanStok>('/persediaan/stok'),
  })

  /* ---------------- Formulir pesanan ---------------- */
  const formPesanan = useForm<DataPesanan>({
    resolver: zodResolver(skemaPesanan),
    defaultValues: {
      tanggal_pesanan: hariIni(),
      tanggal_perkiraan: '',
      pelanggan_kode: '',
      berat_pesanan_kg: 0,
      harga_per_kg: 0,
      status: 'menunggu',
      catatan: '',
    },
  })

  const nilaiPesanan = formPesanan.watch()
  const totalPratinjau = useMemo(
    () =>
      (Number(nilaiPesanan.berat_pesanan_kg) || 0) * (Number(nilaiPesanan.harga_per_kg) || 0),
    [nilaiPesanan.berat_pesanan_kg, nilaiPesanan.harga_per_kg],
  )

  const simpanPesanan = useApiMutation<DataPesanan, Pesanan>({
    fn: (data) =>
      api.post<Pesanan>('/pesanan', {
        tanggal_pesanan: data.tanggal_pesanan,
        tanggal_perkiraan: data.tanggal_perkiraan || null,
        pelanggan_kode: data.pelanggan_kode?.trim() ? data.pelanggan_kode.trim() : null,
        berat_pesanan_kg: data.berat_pesanan_kg,
        harga_per_kg: data.harga_per_kg,
        status: data.status,
        catatan: data.catatan?.trim() ? data.catatan.trim() : null,
      }),
    invalidasi: [['pesanan'], ['dashboard'], ['laporan']],
    onSuccess: (hasil) => {
      toast.sukses(`Pesanan ${hasil.kode} berhasil dibuat.`)
      formPesanan.reset({
        tanggal_pesanan: hariIni(),
        tanggal_perkiraan: '',
        pelanggan_kode: '',
        berat_pesanan_kg: 0,
        harga_per_kg: 0,
        status: 'menunggu',
        catatan: '',
      })
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  /* ---------------- Formulir realisasi ---------------- */
  const formRealisasi = useForm<DataRealisasi>({
    resolver: zodResolver(skemaRealisasi),
    defaultValues: {
      pesanan_id: 0,
      tanggal: hariIni(),
      berat_diserahkan_kg: 0,
      harga_per_kg: 0,
      catatan: '',
    },
  })

  const pesananAktif = useMemo(
    () =>
      (pesanan.data?.data ?? []).filter((item) =>
        ['draft', 'menunggu'].includes(item.status),
      ),
    [pesanan.data],
  )

  const simpanRealisasi = useApiMutation<DataRealisasi, Penjualan>({
    fn: (data) =>
      api.post<Penjualan>(`/pesanan/${data.pesanan_id}/realisasi`, {
        tanggal: data.tanggal,
        berat_diserahkan_kg: data.berat_diserahkan_kg,
        harga_per_kg: data.harga_per_kg,
        catatan: data.catatan?.trim() ? data.catatan.trim() : null,
      }),
    invalidasi: [['pesanan'], ['penjualan'], ['persediaan'], ['dashboard'], ['laporan']],
    onSuccess: () => {
      toast.sukses('Realisasi penjualan berhasil disimpan dan stok telah dipotong.')
      formRealisasi.reset({
        pesanan_id: 0,
        tanggal: hariIni(),
        berat_diserahkan_kg: 0,
        harga_per_kg: 0,
        catatan: '',
      })
      setGalatServer(null)
      setGalatKonflik(null)
    },
    onError: (galat) => {
      if (galat instanceof ApiRequestError && galat.status === 409) {
        setGalatKonflik(
          `${galat.message} Realisasi ditolak karena jumlah telur yang diserahkan melebihi stok yang tersedia.`,
        )
        setGalatServer(null)
        return
      }
      setGalatKonflik(null)
      setGalatServer(pesanGalat(galat))
    },
  })

  const kolomPesanan = useMemo<ColumnDef<Pesanan, unknown>[]>(
    () => [
      { accessorKey: 'kode', header: 'Kode Pesanan' },
      {
        accessorKey: 'tanggal_pesanan',
        header: 'Tanggal',
        cell: (info) => formatTanggal(info.getValue<string>()),
      },
      {
        accessorKey: 'pelanggan_kode',
        header: 'Pelanggan',
        cell: (info) => info.getValue<string | null>() ?? '-',
      },
      {
        accessorKey: 'berat_pesanan_kg',
        header: 'Berat',
        cell: (info) => formatKg(info.getValue<number>()),
      },
      {
        accessorKey: 'harga_per_kg',
        header: 'Harga/kg',
        cell: (info) => formatRupiah(info.getValue<number>()),
      },
      {
        accessorKey: 'total',
        header: 'Total',
        cell: (info) => (
          <span className="font-medium text-slate-900">{formatRupiah(info.getValue<number>())}</span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: (info) => {
          const status = info.getValue<string>()
          return <Badge nada={nadaStatusPesanan(status)}>{labelStatusPesanan(status)}</Badge>
        },
      },
      {
        id: 'dibuat_oleh',
        accessorFn: (baris) => baris.dibuat_oleh?.nama ?? '',
        header: 'Dicatat Oleh',
        cell: (info) => String(info.getValue<string>()),
      },
    ],
    [],
  )

  const kolomPenjualan = useMemo<ColumnDef<Penjualan, unknown>[]>(
    () => [
      {
        accessorKey: 'tanggal',
        header: 'Tanggal',
        cell: (info) => formatTanggal(info.getValue<string>()),
      },
      {
        accessorKey: 'pesanan_id',
        header: 'Pesanan',
        cell: (info) => {
          const id = info.getValue<number | null>()
          return id ? `#${id}` : '-'
        },
      },
      {
        accessorKey: 'berat_diserahkan_kg',
        header: 'Berat Diserahkan',
        cell: (info) => formatKg(info.getValue<number>()),
      },
      {
        accessorKey: 'harga_per_kg',
        header: 'Harga/kg',
        cell: (info) => formatRupiah(info.getValue<number>()),
      },
      {
        accessorKey: 'total',
        header: 'Total',
        cell: (info) => (
          <span className="font-medium text-slate-900">{formatRupiah(info.getValue<number>())}</span>
        ),
      },
      {
        id: 'dibuat_oleh',
        accessorFn: (baris) => baris.dibuat_oleh?.nama ?? '',
        header: 'Dicatat Oleh',
        cell: (info) => String(info.getValue<string>()),
      },
    ],
    [],
  )

  return (
    <div>
      <JudulHalaman
        judul="Penjualan"
        deskripsi="Pesanan telur dan realisasi penyerahan yang memotong stok."
      />

      {galatServer ? (
        <Alert nada="bahaya" judul="Gagal menyimpan data" className="mb-5">
          {galatServer}
        </Alert>
      ) : null}

      {galatKonflik ? (
        <Alert nada="peringatan" judul="Realisasi ditolak" className="mb-5">
          {galatKonflik}
        </Alert>
      ) : null}

      {/* Kartu ringkasan */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Omzet hari ini"
          nilai={
            omzet.isLoading ? '…' : formatRupiah(omzet.data?.harian?.[0]?.omzet ?? 0)
          }
          keterangan="Transaksi pada tanggal terakhir"
          ikon={<Banknote className="size-5" aria-hidden="true" />}
          nada="aksen"
        />
        <StatCard
          label="Total omzet"
          nilai={omzet.isLoading ? '…' : formatRupiah(omzet.data?.total_omzet ?? 0)}
          keterangan={`${omzet.data?.jumlah_transaksi ?? 0} transaksi · ${formatKg(omzet.data?.total_kg ?? 0)}`}
          ikon={<Banknote className="size-5" aria-hidden="true" />}
          nada="aksen"
        />
        <StatCard
          label="Pesanan aktif"
          nilai={String(
            (pesanan.data?.data ?? []).filter((item) =>
              ['draft', 'menunggu'].includes(item.status),
            ).length,
          )}
          keterangan="Pesanan menunggu-mindah"
          ikon={<ShoppingCart className="size-5" aria-hidden="true" />}
          nada="brand"
        />
        <StatCard
          label="Stok tersedia"
          nilai={stok.isLoading ? '…' : formatKg(stok.data?.saldo_kg ?? 0)}
          keterangan="Saldo sistem terkini"
          ikon={<PackageCheck className="size-5" aria-hidden="true" />}
          nada="brand"
        />
      </div>

      <Tabs
        className="mt-6"
        aktif={tab}
        onGanti={setTab}
        items={[
          { id: 'pesanan', label: 'Pesanan' },
          { id: 'realisasi', label: 'Realisasi' },
          { id: 'riwayat', label: 'Riwayat Penjualan' },
        ]}
      />

      {tab === 'pesanan' ? (
        <TabPanel id="penjualan" tabId="pesanan">
          <div className="grid gap-5 lg:grid-cols-3">
            <Card judul="Buat Pesanan" deskripsi="Pesanan tidak mengubah stok sampai direalisasikan.">
              <FormProvider {...formPesanan}>
                <form
                  onSubmit={formPesanan.handleSubmit((data) => {
                    setGalatServer(null)
                    simpanPesanan.mutate(data)
                  })}
                  className="space-y-4"
                  noValidate
                >
                <FormField name="tanggal_pesanan" label="Tanggal Pesanan" required>
                  <DateField name="tanggal_pesanan" max={hariIni()} />
                </FormField>

                <FormField name="tanggal_perkiraan" label="Tanggal Perkiraan" petunjuk="Opsional.">
                  <DateField name="tanggal_perkiraan" />
                </FormField>

                <FormField
                  name="pelanggan_kode"
                  label="Kode Pelanggan"
                  petunjuk="Opsional dan bersifat anonim, mis. P-001."
                >
                  <TextField name="pelanggan_kode" placeholder="P-001" maxLength={20} />
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField name="berat_pesanan_kg" label="Berat Pesanan" required>
                    <NumberField name="berat_pesanan_kg" min={0} step={0.01} satuan="kg" />
                  </FormField>
                  <FormField name="harga_per_kg" label="Harga per kg" required>
                    <NumberField name="harga_per_kg" min={0} step={100} satuan="Rp" />
                  </FormField>
                </div>

                <FormField name="status" label="Status Awal" required>
                  <SelectField
                    name="status"
                    opsi={[
                      { value: 'menunggu', label: 'Menunggu' },
                      { value: 'draft', label: 'Draft (belum diproses)' },
                    ]}
                  />
                </FormField>

                <FormField name="catatan" label="Catatan">
                  <TextField name="catatan" multiline rows={2} placeholder="mis. Dikirim pagi" />
                </FormField>

                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total estimasi</span>
                    <span className="font-medium text-slate-900">
                      {formatRupiah(totalPratinjau)}
                    </span>
                  </div>
                </div>

                <Button
                  type="submit"
                  memuat={simpanPesanan.isPending || formPesanan.formState.isSubmitting}
                  className="w-full"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Buat Pesanan
                </Button>
                </form>
              </FormProvider>
            </Card>

            <div className="lg:col-span-2">
              <Card judul="Daftar Pesanan" deskripsi="Pesanan yang tercatat beserta statusnya.">
                <div className="mb-4 flex flex-wrap items-end gap-3">
                  <div className="max-w-xs flex-1">
                    <label htmlFor="filter-status" className="mb-1 block text-sm font-medium text-slate-700">
                      Filter status
                    </label>
                    <select
                      id="filter-status"
                      value={statusFilter}
                      onChange={(event) => {
                        setStatusFilter(event.target.value)
                        setHalaman(1)
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="">Semua status</option>
                      <option value="draft">Draft</option>
                      <option value="menunggu">Menunggu</option>
                      <option value="diserahkan">Diserahkan</option>
                      <option value="lunas">Lunas</option>
                      <option value="batal">Batal</option>
                    </select>
                  </div>
                </div>

                {pesanan.isError ? (
                  <Alert nada="bahaya" judul="Gagal memuat pesanan" className="mb-4">
                    {pesanGalat(pesanan.error)}
                  </Alert>
                ) : null}

                {pesanan.isLoading ? (
                  <TableSkeleton baris={6} kolom={8} />
                ) : (
                  <DataTable
                    data={pesanan.data?.data ?? []}
                    columns={kolomPesanan}
                    meta={pesanan.data?.meta}
                    onHalaman={setHalaman}
                    pencarian={pencarianTertunda}
                    onPencarian={(nilai) => {
                      setPencarian(nilai)
                      setHalaman(1)
                    }}
                    placeholderPencarian="Cari kode, pelanggan, atau catatan…"
                    label="Daftar pesanan telur"
                    kosong={
                      <EmptyState
                        judul="Belum ada pesanan"
                        deskripsi="Belum ada pesanan yang tercatat."
                        ikon={<ShoppingCart className="size-6" aria-hidden="true" />}
                      />
                    }
                  />
                )}
              </Card>
            </div>
          </div>
        </TabPanel>
      ) : null}

      {tab === 'realisasi' ? (
        <TabPanel id="penjualan" tabId="realisasi">
          <div className="grid gap-5 lg:grid-cols-3">
            <Card
              judul="Input Realisasi"
              deskripsi="Penyerahan telur yang memotong stok sebesar berat diserahkan."
            >
              <FormProvider {...formRealisasi}>
                <form
                  onSubmit={formRealisasi.handleSubmit((data) => {
                    setGalatServer(null)
                    setGalatKonflik(null)
                    simpanRealisasi.mutate(data)
                  })}
                  className="space-y-4"
                  noValidate
                >
                <FormField name="pesanan_id" label="Pesanan" required>
                  <SelectField
                    name="pesanan_id"
                    placeholder="— Pilih pesanan —"
                    opsi={pesananAktif.map((item) => ({
                      value: String(item.id),
                      label: `${item.kode} · ${formatKg(item.berat_pesanan_kg)} · ${labelStatusPesanan(item.status)}`,
                    }))}
                  />
                </FormField>

                <FormField name="tanggal" label="Tanggal" required>
                  <DateField name="tanggal" max={hariIni()} />
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField name="berat_diserahkan_kg" label="Berat Diserahkan" required>
                    <NumberField name="berat_diserahkan_kg" min={0} step={0.01} satuan="kg" />
                  </FormField>
                  <FormField name="harga_per_kg" label="Harga per kg" required>
                    <NumberField name="harga_per_kg" min={0} step={100} satuan="Rp" />
                  </FormField>
                </div>

                <FormField name="catatan" label="Catatan">
                  <TextField name="catatan" multiline rows={2} placeholder="Catatan realisasi" />
                </FormField>

                <Alert nada="info">
                  Stok tersedia saat ini {formatKg(stok.data?.saldo_kg ?? 0)}. Realisasi melebihi
                  stok akan ditolak oleh sistem.
                </Alert>

                <Button
                  type="submit"
                  memuat={simpanRealisasi.isPending || formRealisasi.formState.isSubmitting}
                  className="w-full"
                >
                  <PackageCheck className="size-4" aria-hidden="true" />
                  Simpan Realisasi
                </Button>
                </form>
              </FormProvider>
            </Card>

            <div className="lg:col-span-2">
              <Card judul="Pesanan Menunggu Realisasi" deskripsi="Pesanan yang belum diserahkan.">
                {pesanan.isLoading ? (
                  <TableSkeleton baris={5} kolom={6} />
                ) : pesananAktif.length === 0 ? (
                  <EmptyState
                    judul="Tidak ada pesanan aktif"
                    deskripsi="Semua pesanan sudah direalisasikan atau dibatalkan."
                    ikon={<PackageCheck className="size-6" aria-hidden="true" />}
                  />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {pesananAktif.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="text-sm font-medium text-slate-900">{item.kode}</p>
                          <p className="text-sm text-slate-600">
                            {formatKg(item.berat_pesanan_kg)} · {formatRupiah(item.total)}
                          </p>
                        </div>
                        <Badge nada={nadaStatusPesanan(item.status)}>
                          {labelStatusPesanan(item.status)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </TabPanel>
      ) : null}

      {tab === 'riwayat' ? (
        <TabPanel id="penjualan" tabId="riwayat">
          <Card judul="Riwayat Penjualan" deskripsi="Seluruh transaksi penjualan telur.">
            {penjualan.isError ? (
              <Alert nada="bahaya" judul="Gagal memuat riwayat penjualan" className="mb-4">
                {pesanGalat(penjualan.error)}
              </Alert>
            ) : null}

            {penjualan.isLoading ? (
              <TableSkeleton baris={6} kolom={6} />
            ) : (
              <DataTable
                data={penjualan.data?.data ?? []}
                columns={kolomPenjualan}
                meta={penjualan.data?.meta}
                onHalaman={setHalamanPenjualan}
                label="Riwayat penjualan telur"
                kosong={
                  <EmptyState
                    judul="Belum ada transaksi penjualan"
                    deskripsi="Belum ada telur yang diserahkan ke pelanggan."
                    ikon={<Banknote className="size-6" aria-hidden="true" />}
                  />
                }
              />
            )}
          </Card>
        </TabPanel>
      ) : null}
    </div>
  )
}

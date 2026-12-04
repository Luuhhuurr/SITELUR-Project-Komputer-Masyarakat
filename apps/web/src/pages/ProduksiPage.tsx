import { useEffect, useMemo, useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Egg, Plus } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { api, getPaginasi, type Paginasi } from '@/lib/api'
import { pesanGalat, useApiMutation, useApiQuery } from '@/hooks/useApi'
import { useToast } from '@/hooks/useToast'
import { useDebounce } from '@/hooks/useDebounce'
import { useAuth } from '@/context/AuthContext'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { TableSkeleton } from '@/components/ui/Spinner'
import { FormField } from '@/components/forms/FormField'
import { NumberField } from '@/components/forms/NumberField'
import { DateField } from '@/components/forms/DateField'
import { TextField } from '@/components/forms/TextField'
import { formatKg, formatPersen, formatTanggal, hariIni } from '@/lib/format'
import type { Populasi, Produksi, RingkasanStok } from '@/types/api'

const skemaProduksi = z
  .object({
    tanggal: z
      .string()
      .min(1, 'Tanggal wajib diisi.')
      .refine((nilai) => nilai <= hariIni(), 'Tanggal tidak boleh melebihi hari ini.'),
    jumlah_butir: z
      .number({ invalid_type_error: 'Jumlah butir harus berupa angka.' })
      .int('Jumlah butir harus bilangan bulat.')
      .min(0, 'Jumlah butir tidak boleh negatif.')
      .max(1_000_000, 'Nilai di luar batas wajar.'),
    berat_total_kg: z
      .number({ invalid_type_error: 'Berat total harus berupa angka.' })
      .min(0, 'Berat total tidak boleh negatif.')
      .max(99_999.999, 'Nilai di luar batas wajar.'),
    berat_rusak_kg: z
      .number({ invalid_type_error: 'Berat rusak harus berupa angka.' })
      .min(0, 'Berat telur rusak tidak boleh negatif.')
      .max(99_999.999, 'Nilai di luar batas wajar.'),
    populasi_ayam: z
      .number({ invalid_type_error: 'Populasi ayam harus berupa angka.' })
      .int('Populasi ayam harus bilangan bulat.')
      .min(1, 'Populasi ayam harus minimal 1 ekor.'),
    catatan: z.string().max(500, 'Catatan maksimal 500 karakter.').optional(),
  })
  .refine((data) => data.berat_rusak_kg <= data.berat_total_kg, {
    message: 'Berat telur rusak tidak boleh melebihi berat total.',
    path: ['berat_rusak_kg'],
  })

type DataProduksi = z.infer<typeof skemaProduksi>

export function ProduksiPage() {
  const toast = useToast()
  const { punyaPeran } = useAuth()
  const bolehInput = punyaPeran('petugas', 'pengurus', 'admin')

  const [halaman, setHalaman] = useState(1)
  const [perHalaman] = useState(25)
  const [dari, setDari] = useState('')
  const [sampai, setSampai] = useState('')
  const [pencarian, setPencarian] = useState('')
  const pencarianTertunda = useDebounce(pencarian, 300)
  const [galatServer, setGalatServer] = useState<string | null>(null)

  const methods = useForm<DataProduksi>({
    resolver: zodResolver(skemaProduksi),
    defaultValues: {
      tanggal: hariIni(),
      jumlah_butir: 0,
      berat_total_kg: 0,
      berat_rusak_kg: 0,
      populasi_ayam: 0,
      catatan: '',
    },
  })

  const {
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { isSubmitting },
  } = methods

  const nilai = watch()

  const produksi = useApiQuery<Paginasi<Produksi>>({
    queryKey: ['produksi', { halaman, perHalaman, dari, sampai, pencarian: pencarianTertunda }],
    queryFn: () =>
      getPaginasi<Produksi>('/produksi', {
        halaman,
        per_halaman: perHalaman,
        dari,
        sampai,
      }),
  })

  const populasi = useApiQuery<Populasi[]>({
    queryKey: ['populasi'],
    queryFn: () => api.get<Populasi[]>('/populasi'),
  })

  const stok = useApiQuery<RingkasanStok>({
    queryKey: ['persediaan', 'stok'],
    queryFn: () => api.get<RingkasanStok>('/persediaan/stok'),
  })

  // Isi otomatis populasi ayam dari catatan populasi terakhir pada/t sebelum tanggal form.
  useEffect(() => {
    const daftar = populasi.data ?? []
    if (daftar.length === 0) return
    const tanggalForm = nilai.tanggal || hariIni()
    const kandidat = [...daftar]
      .filter((item) => item.tanggal <= tanggalForm)
      .sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1))
    const terpilih = kandidat[0] ?? [...daftar].sort((a, b) => (a.tanggal < b.tanggal ? 1 : -1))[0]
    if (terpilih && (!nilai.populasi_ayam || nilai.populasi_ayam === 0)) {
      setValue('populasi_ayam', terpilih.jumlah_ayam)
    }
  }, [populasi.data, nilai.tanggal, nilai.populasi_ayam, setValue])

  const pratinjau = useMemo(() => {
    const total = Number(nilai.berat_total_kg) || 0
    const rusak = Number(nilai.berat_rusak_kg) || 0
    const butir = Number(nilai.jumlah_butir) || 0
    const populasi = Number(nilai.populasi_ayam) || 0
    const layak = Math.max(0, total - rusak)
    const produktivitas = populasi > 0 ? (butir / populasi) * 100 : 0
    const saldo = stok.data?.saldo_kg ?? 0
    return { layak, produktivitas, pratinjauStok: saldo + layak }
  }, [nilai, stok.data])

  const simpan = useApiMutation<DataProduksi, Produksi>({
    fn: (data) =>
      api.post<Produksi>('/produksi', {
        tanggal: data.tanggal,
        jumlah_butir: data.jumlah_butir,
        berat_total_kg: data.berat_total_kg,
        berat_rusak_kg: data.berat_rusak_kg,
        populasi_ayam: data.populasi_ayam,
        catatan: data.catatan?.trim() ? data.catatan.trim() : null,
      }),
    invalidasi: [['produksi'], ['persediaan'], ['dashboard'], ['laporan']],
    onSuccess: (hasil) => {
      toast.sukses(`Produksi ${formatTanggal(hasil.tanggal)} berhasil dicatat.`)
      reset({
        tanggal: hariIni(),
        jumlah_butir: 0,
        berat_total_kg: 0,
        berat_rusak_kg: 0,
        populasi_ayam: 0,
        catatan: '',
      })
      setGalatServer(null)
    },
    onError: (galat) => {
      setGalatServer(pesanGalat(galat))
    },
  })

  const kirim = handleSubmit((data) => {
    setGalatServer(null)
    simpan.mutate(data)
  })

  const kolom = useMemo<ColumnDef<Produksi, unknown>[]>(
    () => [
      {
        accessorKey: 'tanggal',
        header: 'Tanggal',
        cell: (info) => formatTanggal(info.getValue<string>()),
      },
      {
        accessorKey: 'jumlah_butir',
        header: 'Butir',
        cell: (info) => info.getValue<number>().toLocaleString('id-ID'),
      },
      {
        accessorKey: 'berat_total_kg',
        header: 'Berat Total',
        cell: (info) => formatKg(info.getValue<number>()),
      },
      {
        accessorKey: 'berat_rusak_kg',
        header: 'Rusak',
        cell: (info) => formatKg(info.getValue<number>()),
      },
      {
        accessorKey: 'produktivitas_pct',
        header: 'Produktivitas',
        cell: (info) => formatPersen(info.getValue<number>(), 2),
      },
      {
        accessorKey: 'stok_setelah',
        header: 'Stok Setelah',
        cell: (info) =>
          info.getValue<number | undefined>() !== undefined
            ? formatKg(info.getValue<number>())
            : '-',
      },
      {
        id: 'dicatat_oleh',
        accessorFn: (baris) => baris.dicatat_oleh?.nama ?? '',
        header: 'Dicatat Oleh',
        cell: (info) => String(info.getValue<string>()),
      },
    ],
    [],
  )

  return (
    <div>
      <JudulHalaman
        judul="Produksi"
        deskripsi="Catat produksi telur harian. Setiap pencatatan menambah stok sebesar berat layak jual."
      />

      {galatServer ? (
        <Alert nada="bahaya" judul="Gagal menyimpan produksi" className="mb-5">
          {galatServer}
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        {bolehInput ? (
          <Card judul="Catat Produksi" deskripsi="Isi data produksi hari ini" className="lg:col-span-1">
            <FormProvider {...methods}>
              <form onSubmit={kirim} className="space-y-4" noValidate>
                <FormField name="tanggal" label="Tanggal" required>
                  <DateField name="tanggal" max={hariIni()} />
                </FormField>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField name="jumlah_butir" label="Jumlah Butir" required>
                    <NumberField name="jumlah_butir" min={0} step={1} placeholder="0" />
                  </FormField>
                  <FormField name="populasi_ayam" label="Populasi Ayam" required>
                    <NumberField name="populasi_ayam" min={1} step={1} placeholder="0" satuan="ekor" />
                  </FormField>
                  <FormField name="berat_total_kg" label="Berat Total" required>
                    <NumberField name="berat_total_kg" min={0} step={0.01} placeholder="0,00" satuan="kg" />
                  </FormField>
                  <FormField name="berat_rusak_kg" label="Berat Rusak" required>
                    <NumberField name="berat_rusak_kg" min={0} step={0.01} placeholder="0,00" satuan="kg" />
                  </FormField>
                </div>

                <FormField name="catatan" label="Catatan" petunjuk="Opsional, mis. pengumpulan pagi dan sore digabung.">
                  <TextField name="catatan" multiline rows={2} placeholder="Catatan produksi" />
                </FormField>

                {/* Pratinjau hasil */}
                <div className="rounded-lg bg-slate-50 p-3 text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Pratinjau sebelum disimpan
                  </p>
                  <dl className="mt-2 space-y-1">
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Berat layak jual</dt>
                      <dd className="font-medium text-slate-900">{formatKg(pratinjau.layak)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Produktivitas</dt>
                      <dd className="font-medium text-slate-900">
                        {formatPersen(pratinjau.produktivitas, 2)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">Pratinjau stok setelah</dt>
                      <dd className="font-medium text-slate-900">
                        {formatKg(pratinjau.pratinjauStok)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <Button type="submit" memuat={simpan.isPending || isSubmitting} className="w-full">
                  <Plus className="size-4" aria-hidden="true" />
                  Simpan Produksi
                </Button>
              </form>
            </FormProvider>
          </Card>
        ) : null}

        <div className={bolehInput ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <Card judul="Riwayat Produksi" deskripsi="Data produksi yang sudah dicatat">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="filter-dari" className="mb-1 block text-sm font-medium text-slate-700">
                  Dari tanggal
                </label>
                <input
                  id="filter-dari"
                  type="date"
                  value={dari}
                  max={sampai || undefined}
                  onChange={(event) => {
                    setDari(event.target.value)
                    setHalaman(1)
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="filter-sampai"
                  className="mb-1 block text-sm font-medium text-slate-700"
                >
                  Sampai tanggal
                </label>
                <input
                  id="filter-sampai"
                  type="date"
                  value={sampai}
                  min={dari || undefined}
                  onChange={(event) => {
                    setSampai(event.target.value)
                    setHalaman(1)
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {produksi.isError ? (
              <Alert nada="bahaya" judul="Gagal memuat data produksi" className="mb-4">
                {pesanGalat(produksi.error)}
              </Alert>
            ) : null}

            {produksi.isLoading ? (
              <TableSkeleton baris={6} kolom={7} />
            ) : (
              <DataTable
                data={produksi.data?.data ?? []}
                columns={kolom}
                meta={produksi.data?.meta}
                onHalaman={setHalaman}
                pencarian={pencarianTertunda}
                onPencarian={(nilai) => {
                  setPencarian(nilai)
                  setHalaman(1)
                }}
                placeholderPencarian="Cari tanggal, petugas, atau catatan…"
                label="Riwayat produksi telur"
                kosong={
                  <EmptyState
                    judul="Belum ada data produksi"
                    deskripsi="Belum ada catatan produksi pada rentang tanggal yang dipilih."
                    ikon={<Egg className="size-6" aria-hidden="true" />}
                  />
                }
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

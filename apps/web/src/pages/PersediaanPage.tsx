import { useMemo, useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { ColumnDef } from '@tanstack/react-table'
import { Check, Package, Scale, X } from 'lucide-react'
import { api } from '@/lib/api'
import { pesanGalat, useApiMutation, useApiQuery } from '@/hooks/useApi'
import { useToast } from '@/hooks/useToast'
import { useDebounce } from '@/hooks/useDebounce'
import { useAuth } from '@/context/AuthContext'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Badge, labelJenisLedger } from '@/components/ui/Badge'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { TableSkeleton } from '@/components/ui/Spinner'
import { StatCard } from '@/components/ui/StatCard'
import { FormField } from '@/components/forms/FormField'
import { NumberField } from '@/components/forms/NumberField'
import { DateField } from '@/components/forms/DateField'
import { TextField } from '@/components/forms/TextField'
import { SelectField } from '@/components/forms/SelectField'
import { formatKg, formatTanggal, formatTanggalWaktu, hariIni } from '@/lib/format'
import type { AlasanKoreksi, EntriLedger, Koreksi, RingkasanStok } from '@/types/api'

const skemaSaldoAwal = z.object({
  tanggal: z.string().min(1, 'Tanggal wajib diisi.'),
  jumlah_kg: z
    .number({ invalid_type_error: 'Jumlah stok harus berupa angka.' })
    .min(0, 'Jumlah stok tidak boleh negatif.')
    .max(99_999.999, 'Nilai di luar batas wajar.'),
  catatan: z.string().max(500, 'Catatan maksimal 500 karakter.').optional(),
})

const skemaRekonsiliasi = z
  .object({
    tanggal: z.string().min(1, 'Tanggal wajib diisi.'),
    stok_fisik_kg: z
      .number({ invalid_type_error: 'Stok fisik harus berupa angka.' })
      .min(0, 'Stok fisik tidak boleh negatif.')
      .max(99_999.999, 'Nilai di luar batas wajar.'),
    alasan: z.string().min(1, 'Alasan koreksi wajib diisi.'),
    catatan: z.string().max(500, 'Catatan maksimal 500 karakter.').optional(),
  })
  .refine((data) => data.alasan.trim().length >= 5, {
    message: 'Alasan koreksi wajib diisi (minimal 5 karakter).',
    path: ['alasan'],
  })

type DataSaldoAwal = z.infer<typeof skemaSaldoAwal>
type DataRekonsiliasi = z.infer<typeof skemaRekonsiliasi>

export function PersediaanPage() {
  const toast = useToast()
  const { punyaPeran } = useAuth()
  const bolehKelola = punyaPeran('pengurus', 'admin')
  const bolehUsulkan = punyaPeran('petugas', 'pengurus', 'admin')

  const [pencarian, setPencarian] = useState('')
  const pencarianTertunda = useDebounce(pencarian, 300)
  const [galatServer, setGalatServer] = useState<string | null>(null)
  const [koreksiTolak, setKoreksiTolak] = useState<Koreksi | null>(null)
  const [koreksiSetujui, setKoreksiSetujui] = useState<Koreksi | null>(null)
  const [alasanTolak, setAlasanTolak] = useState('')

  const stok = useApiQuery<RingkasanStok>({
    queryKey: ['persediaan', 'stok'],
    queryFn: () => api.get<RingkasanStok>('/persediaan/stok'),
  })

  const ledger = useApiQuery<EntriLedger[]>({
    queryKey: ['persediaan', 'ledger'],
    queryFn: () => api.get<EntriLedger[]>('/persediaan/ledger'),
  })

  const koreksi = useApiQuery<Koreksi[]>({
    queryKey: ['persediaan', 'koreksi'],
    queryFn: () => api.get<Koreksi[]>('/persediaan/koreksi'),
  })

  const alasanKoreksi = useApiQuery<AlasanKoreksi[]>({
    queryKey: ['referensi', 'alasan-koreksi'],
    queryFn: () => api.get<AlasanKoreksi[]>('/referensi/alasan-koreksi'),
  })

  /* ---------------- Formulir saldo awal ---------------- */
  const formSaldo = useForm<DataSaldoAwal>({
    resolver: zodResolver(skemaSaldoAwal),
    defaultValues: { tanggal: hariIni(), jumlah_kg: 0, catatan: '' },
  })

  const simpanSaldo = useApiMutation<DataSaldoAwal, unknown>({
    fn: (data) =>
      api.post('/persediaan/saldo-awal', {
        tanggal: data.tanggal,
        jumlah_kg: data.jumlah_kg,
        catatan: data.catatan?.trim() ? data.catatan.trim() : null,
      }),
    invalidasi: [['persediaan'], ['dashboard']],
    onSuccess: () => {
      toast.sukses('Saldo awal periode berhasil disimpan.')
      formSaldo.reset({ tanggal: hariIni(), jumlah_kg: 0, catatan: '' })
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  /* ---------------- Formulir rekonsiliasi ---------------- */
  const formRekonsiliasi = useForm<DataRekonsiliasi>({
    resolver: zodResolver(skemaRekonsiliasi),
    defaultValues: { tanggal: hariIni(), stok_fisik_kg: 0, alasan: '', catatan: '' },
  })

  const simpanRekonsiliasi = useApiMutation<DataRekonsiliasi, Koreksi>({
    fn: (data) =>
      api.post<Koreksi>('/persediaan/rekonsiliasi', {
        tanggal: data.tanggal,
        stok_fisik_kg: data.stok_fisik_kg,
        alasan: data.catatan?.trim()
          ? `${data.alasan.trim()} — ${data.catatan.trim()}`
          : data.alasan.trim(),
      }),
    invalidasi: [['persediaan'], ['dashboard']],
    onSuccess: () => {
      toast.sukses('Usulan koreksi stok berhasil dibuat dan menunggu persetujuan.')
      formRekonsiliasi.reset({ tanggal: hariIni(), stok_fisik_kg: 0, alasan: '', catatan: '' })
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  /* ---------------- Persetujuan koreksi ---------------- */
  const setujui = useApiMutation<number, unknown>({
    fn: (id) => api.post(`/persediaan/koreksi/${id}/setujui`),
    invalidasi: [['persediaan'], ['dashboard']],
    onSuccess: () => {
      toast.sukses('Koreksi stok disetujui dan telah diterapkan ke saldo sistem.')
      setKoreksiSetujui(null)
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  const tolak = useApiMutation<{ id: number; alasan: string }, unknown>({
    fn: ({ id, alasan }) =>
      api.post(`/persediaan/koreksi/${id}/tolak`, { alasan_penolakan: alasan }),
    invalidasi: [['persediaan'], ['dashboard']],
    onSuccess: () => {
      toast.sukses('Usulan koreksi ditolak.')
      setKoreksiTolak(null)
      setAlasanTolak('')
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  const menungguPersetujuan = useMemo(
    () => (koreksi.data ?? []).filter((item) => item.status === 'usulan'),
    [koreksi.data],
  )

  const kolomLedger = useMemo<ColumnDef<EntriLedger, unknown>[]>(
    () => [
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
          const nada =
            jenis === 'masuk'
              ? 'sukses'
              : jenis === 'keluar'
                ? 'bahaya'
                : jenis === 'koreksi'
                  ? 'peringatan'
                  : 'netral'
          return <Badge nada={nada}>{labelJenisLedger(jenis)}</Badge>
        },
      },
      {
        accessorKey: 'delta_kg',
        header: 'Delta',
        cell: (info) => {
          const nilai = info.getValue<number>()
          const kelas = nilai > 0 ? 'text-emerald-700' : nilai < 0 ? 'text-red-700' : 'text-slate-600'
          return (
            <span className={`font-medium ${kelas}`}>
              {nilai > 0 ? '+' : ''}
              {formatKg(nilai)}
            </span>
          )
        },
      },
      {
        accessorKey: 'saldo_setelah',
        header: 'Saldo Setelah',
        cell: (info) => formatKg(info.getValue<number>()),
      },
      {
        accessorKey: 'keterangan',
        header: 'Keterangan',
        cell: (info) => info.getValue<string | null>() ?? '-',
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
        judul="Persediaan"
        deskripsi="Saldo stok sistem, buku besar stok, dan rekonsiliasi stok fisik."
      />

      {galatServer ? (
        <Alert nada="bahaya" judul="Terjadi kesalahan" className="mb-5">
          {galatServer}
        </Alert>
      ) : null}

      {/* Kartu saldo */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Saldo stok sistem"
          nilai={stok.isLoading ? '…' : formatKg(stok.data?.saldo_kg ?? 0)}
          keterangan={
            stok.data?.tanggal_terakhir
              ? `Posisi terakhir ${formatTanggal(stok.data.tanggal_terakhir)}`
              : 'Belum ada transaksi stok'
          }
          ikon={<Package className="size-5" aria-hidden="true" />}
          nada="brand"
        />
        <StatCard
          label="Koreksi menunggu persetujuan"
          nilai={String(menungguPersetujuan.length)}
          keterangan="Perlu disetujui pengurus"
          ikon={<Scale className="size-5" aria-hidden="true" />}
          nada={menungguPersetujuan.length > 0 ? 'bahaya' : 'netral'}
        />
        <StatCard
          label="Entri buku besar"
          nilai={String(ledger.data?.length ?? 0)}
          keterangan="Seluruh perubahan stok tercatat"
          ikon={<Scale className="size-5" aria-hidden="true" />}
          nada="netral"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {/* Formulir rekonsiliasi */}
          {bolehUsulkan ? (
            <Card
              judul="Formulir Rekonsiliasi"
              deskripsi="Usulan koreksi stok hasil timbang fisik. Status awal berupa usulan dan memerlukan persetujuan pengurus."
            >
              <FormProvider {...formRekonsiliasi}>
                <form
                  onSubmit={formRekonsiliasi.handleSubmit((data) => {
                    setGalatServer(null)
                    simpanRekonsiliasi.mutate(data)
                  })}
                  className="space-y-4"
                  noValidate
                >
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField name="tanggal" label="Tanggal" required>
                    <DateField name="tanggal" max={hariIni()} />
                  </FormField>
                  <FormField
                    name="stok_fisik_kg"
                    label="Stok Fisik (kg)"
                    required
                    petunjuk="Hasil penimbangan telur saat rekonsiliasi."
                  >
                    <NumberField name="stok_fisik_kg" min={0} step={0.01} satuan="kg" />
                  </FormField>
                </div>

                <FormField
                  name="alasan"
                  label="Alasan Koreksi"
                  required
                  petunjuk="Pilih alasan utama dari daftar, atau isi manual bila belum tersedia."
                >
                  <SelectField
                    name="alasan"
                    placeholder="— Pilih alasan —"
                    opsi={(alasanKoreksi.data ?? []).map((item) => ({
                      value: item.label,
                      label: item.label,
                    }))}
                  />
                </FormField>

                <FormField name="catatan" label="Catatan Tambahan">
                  <TextField name="catatan" multiline rows={2} placeholder="Rincian kondisi telur saat ditimbang" />
                </FormField>

                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="submit"
                    memuat={simpanRekonsiliasi.isPending || formRekonsiliasi.formState.isSubmitting}
                  >
                    <Scale className="size-4" aria-hidden="true" />
                    Usulkan Koreksi
                  </Button>
                  <span className="text-sm text-slate-500">
                    Saldo sistem saat ini: {formatKg(stok.data?.saldo_kg ?? 0)}
                  </span>
                </div>
                </form>
              </FormProvider>
            </Card>
          ) : null}

          {/* Koreksi menunggu persetujuan */}
          <Card
            judul="Koreksi Menunggu Persetujuan"
            deskripsi="Usulan koreksi yang belum diproses pengurus."
          >
            {koreksi.isLoading ? (
              <TableSkeleton baris={3} kolom={5} />
            ) : menungguPersetujuan.length === 0 ? (
              <EmptyState
                judul="Tidak ada koreksi yang menunggu"
                deskripsi="Semua usulan koreksi stok sudah diproses."
                ikon={<Check className="size-6" aria-hidden="true" />}
              />
            ) : (
              <ul className="space-y-3">
                {menungguPersetujuan.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {formatTanggal(item.tanggal)} · stok fisik {formatKg(item.stok_fisik_kg)}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">
                          Saldo sistem {formatKg(item.saldo_sistem_kg)} · selisih{' '}
                          <span
                            className={
                              item.selisih_kg < 0
                                ? 'font-medium text-red-700'
                                : item.selisih_kg > 0
                                  ? 'font-medium text-emerald-700'
                                  : 'font-medium text-slate-700'
                            }
                          >
                            {item.selisih_kg > 0 ? '+' : ''}
                            {formatKg(item.selisih_kg)}
                          </span>
                        </p>
                        <p className="mt-1 text-sm text-slate-600">Alasan: {item.alasan}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Diusulkan oleh {item.usulan_oleh?.nama ?? '-'} ·{' '}
                          {formatTanggalWaktu(item.dibuat_pada)}
                        </p>
                      </div>
                      {bolehKelola ? (
                        <div className="flex shrink-0 gap-2">
                          <Button
                            ukuran="sm"
                            memuat={setujui.isPending && setujui.variables === item.id}
                            onClick={() => setKoreksiSetujui(item)}
                          >
                            <Check className="size-4" aria-hidden="true" />
                            Setujui
                          </Button>
                          <Button
                            varian="outline"
                            ukuran="sm"
                            onClick={() => {
                              setKoreksiTolak(item)
                              setAlasanTolak('')
                            }}
                          >
                            <X className="size-4" aria-hidden="true" />
                            Tolak
                          </Button>
                        </div>
                      ) : (
                        <Badge nada="peringatan">Menunggu persetujuan</Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Ledger */}
          <Card judul="Buku Besar Stok" deskripsi="Seluruh perubahan saldo stok beserta delta dan saldo setelah.">
            {ledger.isError ? (
              <Alert nada="bahaya" judul="Gagal memuat buku besar stok" className="mb-4">
                {pesanGalat(ledger.error)}
              </Alert>
            ) : null}

            {ledger.isLoading ? (
              <TableSkeleton baris={6} kolom={6} />
            ) : (
              <DataTable
                data={ledger.data ?? []}
                columns={kolomLedger}
                pencarian={pencarianTertunda}
                onPencarian={setPencarian}
                placeholderPencarian="Cari jenis, keterangan, atau petugas…"
                label="Buku besar stok"
                kosong={
                  <EmptyState
                    judul="Buku besar masih kosong"
                    deskripsi="Belum ada transaksi stok yang tercatat."
                    ikon={<Scale className="size-6" aria-hidden="true" />}
                  />
                }
              />
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {/* Saldo awal */}
          {bolehKelola ? (
            <Card
              judul="Saldo Awal Periode"
              deskripsi="Menetapkan stok awal periode berjalan (hanya pengurus dan administrator)."
            >
              <FormProvider {...formSaldo}>
                <form
                  onSubmit={formSaldo.handleSubmit((data) => {
                    setGalatServer(null)
                    simpanSaldo.mutate(data)
                  })}
                  className="space-y-4"
                  noValidate
                >
                  <FormField name="tanggal" label="Tanggal" required>
                    <DateField name="tanggal" max={hariIni()} />
                  </FormField>
                  <FormField name="jumlah_kg" label="Jumlah Stok (kg)" required>
                    <NumberField name="jumlah_kg" min={0} step={0.01} satuan="kg" />
                  </FormField>
                  <FormField name="catatan" label="Catatan">
                    <TextField name="catatan" placeholder="mis. Saldo awal periode" />
                  </FormField>
                  <Button
                    type="submit"
                    memuat={simpanSaldo.isPending || formSaldo.formState.isSubmitting}
                    className="w-full"
                  >
                    Simpan Saldo Awal
                  </Button>
                </form>
              </FormProvider>
            </Card>
          ) : null}

          {/* Riwayat koreksi */}
          <Card judul="Riwayat Koreksi" deskripsi="Seluruh usulan koreksi stok beserta statusnya.">
            {koreksi.isLoading ? (
              <TableSkeleton baris={4} kolom={3} />
            ) : (koreksi.data ?? []).length === 0 ? (
              <EmptyState judul="Belum ada koreksi" deskripsi="Belum ada usulan koreksi stok." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {(koreksi.data ?? []).map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        {formatTanggal(item.tanggal)} · selisih{' '}
                        {item.selisih_kg > 0 ? '+' : ''}
                        {formatKg(item.selisih_kg)}
                      </p>
                      <Badge
                        nada={
                          item.status === 'usulan'
                            ? 'peringatan'
                            : item.status === 'diterima'
                              ? 'sukses'
                              : item.status === 'ditolak'
                                ? 'bahaya'
                                : 'netral'
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{item.alasan}</p>
                    {item.alasan_penolakan ? (
                      <p className="mt-1 text-xs text-red-700">
                        Ditolak: {item.alasan_penolakan}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {/* Dialog penolakan koreksi */}
      <Modal
        terbuka={koreksiTolak !== null}
        onTutup={() => {
          setKoreksiTolak(null)
          setAlasanTolak('')
        }}
        judul="Tolak Usulan Koreksi"
        deskripsi="Alasan penolakan wajib diisi dan tersimpan pada jejak audit."
        footer={
          <>
            <Button
              varian="outline"
              onClick={() => {
                setKoreksiTolak(null)
                setAlasanTolak('')
              }}
            >
              Batal
            </Button>
            <Button
              varian="bahaya"
              memuat={tolak.isPending}
              disabled={alasanTolak.trim().length < 5}
              onClick={() => {
                if (koreksiTolak) tolak.mutate({ id: koreksiTolak.id, alasan: alasanTolak.trim() })
              }}
            >
              Tolak Usulan
            </Button>
          </>
        }
      >
        <label htmlFor="alasan-penolakan" className="mb-1.5 block text-sm font-medium text-slate-700">
          Alasan penolakan
        </label>
        <textarea
          id="alasan-penolakan"
          rows={3}
          value={alasanTolak}
          onChange={(event) => setAlasanTolak(event.target.value)}
          placeholder="mis. Selisih akan dihitung ulang minggu depan."
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <p className="mt-1.5 text-sm text-slate-500">Minimal 5 karakter.</p>
      </Modal>

      {/* Dialog persetujuan koreksi — mengubah saldo stok sehingga perlu konfirmasi. */}
      <Modal
        terbuka={koreksiSetujui !== null}
        onTutup={() => setKoreksiSetujui(null)}
        judul="Setujui Usulan Koreksi?"
        deskripsi="Saldo stok sistem akan disesuaikan dengan hasil hitungan fisik."
        footer={
          <>
            <Button varian="outline" onClick={() => setKoreksiSetujui(null)}>
              Batal
            </Button>
            <Button
              memuat={setujui.isPending}
              onClick={() => {
                if (koreksiSetujui) setujui.mutate(koreksiSetujui.id)
              }}
            >
              Setujui dan Terapkan
            </Button>
          </>
        }
      >
        {koreksiSetujui ? (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Tanggal</dt>
              <dd className="font-medium text-slate-900">{formatTanggal(koreksiSetujui.tanggal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Stok fisik</dt>
              <dd className="font-medium text-slate-900">{formatKg(koreksiSetujui.stok_fisik_kg)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Saldo sistem saat usulan</dt>
              <dd className="font-medium text-slate-900">{formatKg(koreksiSetujui.saldo_sistem_kg)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Selisih</dt>
              <dd className="font-medium text-slate-900">
                {koreksiSetujui.selisih_kg > 0 ? '+' : ''}
                {formatKg(koreksiSetujui.selisih_kg)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Alasan</dt>
              <dd className="text-right font-medium text-slate-900">{koreksiSetujui.alasan}</dd>
            </div>
          </dl>
        ) : null}
      </Modal>
    </div>
  )
}

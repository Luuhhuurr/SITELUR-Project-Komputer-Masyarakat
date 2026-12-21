import { useMemo, useState } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { ColumnDef } from '@tanstack/react-table'
import { KeyRound, Pencil, Plus, UserPlus, UserX, UserCheck } from 'lucide-react'
import { api, getPaginasi, type Paginasi } from '@/lib/api'
import { pesanGalat, useApiMutation, useApiQuery } from '@/hooks/useApi'
import { useToast } from '@/hooks/useToast'
import { useDebounce } from '@/hooks/useDebounce'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Badge, labelPeran } from '@/components/ui/Badge'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { TableSkeleton } from '@/components/ui/Spinner'
import { FormField } from '@/components/forms/FormField'
import { TextField } from '@/components/forms/TextField'
import { SelectField } from '@/components/forms/SelectField'
import { formatTanggalWaktu } from '@/lib/format'
import type { Pengguna, Peran } from '@/types/api'

const skemaPengguna = z.object({
  username: z
    .string()
    .min(3, 'Nama pengguna minimal 3 karakter.')
    .max(64, 'Nama pengguna maksimal 64 karakter.')
    .regex(/^[a-z0-9._-]+$/i, 'Nama pengguna hanya boleh huruf, angka, titik, garis, dan garis bawah.'),
  nama_pengguna: z
    .string()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(120, 'Nama lengkap maksimal 120 karakter.'),
  kata_sandi: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
  peran: z.enum(['petugas', 'pengurus', 'admin']),
})

type DataPengguna = z.infer<typeof skemaPengguna>

export function PenggunaPage() {
  const toast = useToast()
  const [halaman, setHalaman] = useState(1)
  const [pencarian, setPencarian] = useState('')
  const pencarianTertunda = useDebounce(pencarian, 300)
  const [dialogBaru, setDialogBaru] = useState(false)
  const [dialogUbah, setDialogUbah] = useState<Pengguna | null>(null)
  const [galatServer, setGalatServer] = useState<string | null>(null)
  const [resetDialog, setResetDialog] = useState<Pengguna | null>(null)
  const [kataSandiBaru, setKataSandiBaru] = useState('')

  const pengguna = useApiQuery<Paginasi<Pengguna>>({
    queryKey: ['pengguna', { halaman }],
    queryFn: () => getPaginasi<Pengguna>('/pengguna', { halaman, per_halaman: 25 }),
  })

  const formBaru = useForm<DataPengguna>({
    resolver: zodResolver(skemaPengguna),
    defaultValues: { username: '', nama_pengguna: '', kata_sandi: '', peran: 'petugas' },
  })

  const buatPengguna = useApiMutation<DataPengguna, Pengguna>({
    fn: (data) =>
      api.post<Pengguna>('/pengguna', {
        username: data.username.trim(),
        nama_pengguna: data.nama_pengguna.trim(),
        kata_sandi: data.kata_sandi,
        peran: data.peran,
      }),
    invalidasi: [['pengguna']],
    onSuccess: (hasil) => {
      toast.sukses(`Pengguna ${hasil.username} berhasil dibuat.`)
      setDialogBaru(false)
      formBaru.reset({ username: '', nama_pengguna: '', kata_sandi: '', peran: 'petugas' })
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  const ubahPengguna = useApiMutation<{ id: number; data: Partial<Pengguna> }, Pengguna>({
    fn: ({ id, data }) => api.patch<Pengguna>(`/pengguna/${id}`, data),
    invalidasi: [['pengguna']],
    onSuccess: () => {
      toast.sukses('Data pengguna berhasil diperbarui.')
      setDialogUbah(null)
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  const ubahStatus = useApiMutation<{ id: number; aktif: boolean }, Pengguna>({
    fn: ({ id, aktif }) => api.patch<Pengguna>(`/pengguna/${id}`, { aktif }),
    invalidasi: [['pengguna']],
    onSuccess: (_hasil, variabel) => {
      toast.sukses(variabel.aktif ? 'Pengguna diaktifkan kembali.' : 'Pengguna dinonaktifkan.')
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  const resetSandi = useApiMutation<{ id: number; kata_sandi: string }, unknown>({
    fn: ({ id, kata_sandi }) =>
      api.post(`/pengguna/${id}/reset-password`, { kata_sandi: kata_sandi }),
    invalidasi: [['pengguna']],
    onSuccess: () => {
      toast.sukses('Kata sandi pengguna berhasil diatur ulang.')
      setResetDialog(null)
      setKataSandiBaru('')
      setGalatServer(null)
    },
    onError: (galat) => setGalatServer(pesanGalat(galat)),
  })

  const kolom = useMemo<ColumnDef<Pengguna, unknown>[]>(
    () => [
      {
        accessorKey: 'username',
        header: 'Nama Pengguna',
        cell: (info) => (
          <span className="font-medium text-slate-900">{info.getValue<string>()}</span>
        ),
      },
      {
        accessorKey: 'nama_pengguna',
        header: 'Nama Lengkap',
        cell: (info) => info.getValue<string>(),
      },
      {
        accessorKey: 'peran',
        header: 'Peran',
        cell: (info) => {
          const peran = info.getValue<Peran>()
          const nada =
            peran === 'admin' ? 'bahaya' : peran === 'pengurus' ? 'info' : 'netral'
          return <Badge nada={nada}>{labelPeran(peran)}</Badge>
        },
      },
      {
        accessorKey: 'aktif',
        header: 'Status',
        cell: (info) =>
          info.getValue<boolean>() ? (
            <Badge nada="sukses">Aktif</Badge>
          ) : (
            <Badge nada="netral">Nonaktif</Badge>
          ),
      },
      {
        accessorKey: 'dibuat_pada',
        header: 'Dibuat',
        cell: (info) => formatTanggalWaktu(info.getValue<string>()),
      },
      {
        id: 'aksi',
        header: 'Aksi',
        enableSorting: false,
        cell: (info) => {
          const data = info.row.original
          return (
            <div className="flex flex-wrap gap-2">
              <Button
                varian="outline"
                ukuran="sm"
                onClick={() => setDialogUbah(data)}
                ikonKiri={<Pencil className="size-3.5" aria-hidden="true" />}
              >
                Ubah
              </Button>
              <Button
                varian="outline"
                ukuran="sm"
                onClick={() => {
                  setResetDialog(data)
                  setKataSandiBaru('')
                }}
                ikonKiri={<KeyRound className="size-3.5" aria-hidden="true" />}
              >
                Reset Sandi
              </Button>
              <Button
                varian={data.aktif ? 'bahaya' : 'outline'}
                ukuran="sm"
                memuat={ubahStatus.isPending && ubahStatus.variables?.id === data.id}
                onClick={() => ubahStatus.mutate({ id: data.id, aktif: !data.aktif })}
                ikonKiri={
                  data.aktif ? (
                    <UserX className="size-3.5" aria-hidden="true" />
                  ) : (
                    <UserCheck className="size-3.5" aria-hidden="true" />
                  )
                }
              >
                {data.aktif ? 'Nonaktifkan' : 'Aktifkan'}
              </Button>
            </div>
          )
        },
      },
    ],
    [ubahStatus],
  )

  return (
    <div>
      <JudulHalaman
        judul="Pengguna"
        deskripsi="Kelola akun petugas, pengurus, dan administrator."
        aksi={
          <Button
            ukuran="sm"
            onClick={() => {
              formBaru.reset({ username: '', nama_pengguna: '', kata_sandi: '', peran: 'petugas' })
              setDialogBaru(true)
            }}
            ikonKiri={<Plus className="size-4" aria-hidden="true" />}
          >
            Tambah Pengguna
          </Button>
        }
      />

      {galatServer ? (
        <Alert nada="bahaya" judul="Gagal memproses data pengguna" className="mb-5">
          {galatServer}
        </Alert>
      ) : null}

      <Card judul="Daftar Pengguna" deskripsi="Akun yang dapat masuk ke aplikasi.">
        {pengguna.isError ? (
          <Alert nada="bahaya" judul="Gagal memuat pengguna" className="mb-4">
            {pesanGalat(pengguna.error)}
          </Alert>
        ) : null}

        {pengguna.isLoading ? (
          <TableSkeleton baris={6} kolom={6} />
        ) : (
          <DataTable
            data={pengguna.data?.data ?? []}
            columns={kolom}
            meta={pengguna.data?.meta}
            onHalaman={setHalaman}
            pencarian={pencarianTertunda}
            onPencarian={(nilai) => {
              setPencarian(nilai)
              setHalaman(1)
            }}
            placeholderPencarian="Cari nama pengguna atau nama lengkap…"
            label="Daftar pengguna aplikasi"
            kosong={
              <EmptyState
                judul="Belum ada pengguna"
                deskripsi="Belum ada akun yang tercatat di luar akun Anda."
                ikon={<UserPlus className="size-6" aria-hidden="true" />}
              />
            }
          />
        )}
      </Card>

      {/* Dialog tambah pengguna */}
      <Modal
        terbuka={dialogBaru}
        onTutup={() => setDialogBaru(false)}
        judul="Tambah Pengguna"
        deskripsi="Kata sandi minimal 8 karakter dan tidak dapat dibaca kembali."
        footer={
          <>
            <Button varian="outline" onClick={() => setDialogBaru(false)}>
              Batal
            </Button>
            <Button
              memuat={buatPengguna.isPending || formBaru.formState.isSubmitting}
              onClick={() => formBaru.handleSubmit((data) => buatPengguna.mutate(data))()}
            >
              Simpan Pengguna
            </Button>
          </>
        }
      >
        <FormProvider {...formBaru}>
          <form
            onSubmit={formBaru.handleSubmit((data) => buatPengguna.mutate(data))}
            className="space-y-4"
            noValidate
          >
            <FormField name="username" label="Nama Pengguna" required>
              <TextField name="username" placeholder="mis. petugas2" autoComplete="off" />
            </FormField>
            <FormField name="nama_pengguna" label="Nama Lengkap" required>
              <TextField name="nama_pengguna" placeholder="mis. Petugas Dua" />
            </FormField>
            <FormField name="kata_sandi" label="Kata Sandi" required>
              <TextField name="kata_sandi" type="password" placeholder="Minimal 8 karakter" autoComplete="new-password" />
            </FormField>
            <FormField name="peran" label="Peran" required>
              <SelectField
                name="peran"
                opsi={[
                  { value: 'petugas', label: 'Petugas' },
                  { value: 'pengurus', label: 'Pengurus' },
                  { value: 'admin', label: 'Administrator' },
                ]}
              />
            </FormField>
          </form>
        </FormProvider>
      </Modal>

      {/* Dialog ubah pengguna */}
      <Modal
        terbuka={dialogUbah !== null}
        onTutup={() => setDialogUbah(null)}
        judul="Ubah Pengguna"
        deskripsi={dialogUbah ? `Akun ${dialogUbah.username}` : undefined}
        footer={
          <>
            <Button varian="outline" onClick={() => setDialogUbah(null)}>
              Batal
            </Button>
            <Button
              memuat={ubahPengguna.isPending}
              onClick={() => {
                if (!dialogUbah) return
                ubahPengguna.mutate({
                  id: dialogUbah.id,
                  data: {
                    nama_pengguna: dialogUbah.nama_pengguna,
                    peran: dialogUbah.peran,
                  },
                })
              }}
            >
              Simpan Perubahan
            </Button>
          </>
        }
      >
        {dialogUbah ? (
          <div className="space-y-4">
            <div>
              <label htmlFor="ubah-nama" className="mb-1.5 block text-sm font-medium text-slate-700">
                Nama Lengkap
              </label>
              <input
                id="ubah-nama"
                type="text"
                value={dialogUbah.nama_pengguna}
                onChange={(event) =>
                  setDialogUbah({ ...dialogUbah, nama_pengguna: event.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ubah-peran" className="mb-1.5 block text-sm font-medium text-slate-700">
                Peran
              </label>
              <select
                id="ubah-peran"
                value={dialogUbah.peran}
                onChange={(event) =>
                  setDialogUbah({ ...dialogUbah, peran: event.target.value as Peran })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="petugas">Petugas</option>
                <option value="pengurus">Pengurus</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
            <p className="text-sm text-slate-500">
              Nama pengguna tidak dapat diubah. Gunakan tombol Reset Sandi untuk membuat kata sandi
              baru.
            </p>
          </div>
        ) : null}
      </Modal>

      {/* Dialog reset kata sandi */}
      <Modal
        terbuka={resetDialog !== null}
        onTutup={() => {
          setResetDialog(null)
          setKataSandiBaru('')
        }}
        judul="Atur Ulang Kata Sandi"
        deskripsi={resetDialog ? `Akun ${resetDialog.username}` : undefined}
        footer={
          <>
            <Button
              varian="outline"
              onClick={() => {
                setResetDialog(null)
                setKataSandiBaru('')
              }}
            >
              Batal
            </Button>
            <Button
              memuat={resetSandi.isPending}
              disabled={kataSandiBaru.length < 8}
              onClick={() => {
                if (!resetDialog) return
                resetSandi.mutate({ id: resetDialog.id, kata_sandi: kataSandiBaru })
              }}
            >
              Atur Ulang
            </Button>
          </>
        }
      >
        <Alert nada="peringatan" judul="Kata sandi lama langsung tidak berlaku" className="mb-4">
          Tindakan ini menggantikan kata sandi {resetDialog ? `milik ${resetDialog.username} ` : ''}dan
          tidak dapat dibatalkan. Beri tahu pengguna sebelum melanjutkan.
        </Alert>

        <label htmlFor="sandi-baru" className="mb-1.5 block text-sm font-medium text-slate-700">
          Kata Sandi Baru
        </label>
        <input
          id="sandi-baru"
          type="password"
          value={kataSandiBaru}
          onChange={(event) => setKataSandiBaru(event.target.value)}
          placeholder="Minimal 8 karakter"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <p className="mt-1.5 text-sm text-slate-500">Minimal 8 karakter.</p>
      </Modal>
    </div>
  )
}

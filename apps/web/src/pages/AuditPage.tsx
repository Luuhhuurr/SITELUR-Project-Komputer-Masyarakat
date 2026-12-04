import { useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { ChevronDown, ChevronRight, ScrollText } from 'lucide-react'
import { getPaginasi, type Paginasi } from '@/lib/api'
import { pesanGalat, useApiQuery } from '@/hooks/useApi'
import { JudulHalaman } from '@/components/layout/AppLayout'
import { Card } from '@/components/ui/Card'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { DataTable } from '@/components/ui/Table'
import { EmptyState } from '@/components/ui/EmptyState'
import { TableSkeleton } from '@/components/ui/Spinner'
import { formatTanggalWaktu } from '@/lib/format'
import type { AuditLog } from '@/types/api'

const OPSI_AKSI = [
  { value: '', label: 'Semua aksi' },
  { value: 'create', label: 'Dibuat' },
  { value: 'update', label: 'Diperbarui' },
  { value: 'delete', label: 'Dihapus' },
  { value: 'approve', label: 'Disetujui' },
  { value: 'reject', label: 'Ditolak' },
]

const OPSI_ENTITAS = [
  { value: '', label: 'Semua entitas' },
  { value: 'produksi', label: 'Produksi' },
  { value: 'pesanan', label: 'Pesanan' },
  { value: 'penjualan', label: 'Penjualan' },
  { value: 'koreksi', label: 'Koreksi' },
  { value: 'pengguna', label: 'Pengguna' },
  { value: 'populasi', label: 'Populasi' },
]

export function AuditPage() {
  const [halaman, setHalaman] = useState(1)
  const [aksi, setAksi] = useState('')
  const [entitas, setEntitas] = useState('')
  const [terbuka, setTerbuka] = useState<number[]>([])

  const audit = useApiQuery<Paginasi<AuditLog>>({
    queryKey: ['audit', { halaman, aksi, entitas }],
    queryFn: () =>
      getPaginasi<AuditLog>('/audit', {
        halaman,
        per_halaman: 25,
        aksi: aksi || undefined,
        entitas: entitas || undefined,
      }),
  })

  const kolom = useMemo<ColumnDef<AuditLog, unknown>[]>(
    () => [
      {
        accessorKey: 'dibuat_pada',
        header: 'Waktu',
        cell: (info) => (
          <span className="whitespace-nowrap">{formatTanggalWaktu(info.getValue<string>())}</span>
        ),
      },
      {
        accessorKey: 'pengguna',
        header: 'Pelaku',
        cell: (info) => info.getValue<AuditLog['pengguna']>()?.nama ?? '-',
      },
      {
        accessorKey: 'aksi',
        header: 'Aksi',
        cell: (info) => {
          const nilai = info.getValue<string>()
          const nada =
            nilai === 'delete' || nilai === 'reject'
              ? 'bahaya'
              : nilai === 'approve'
                ? 'sukses'
                : nilai === 'update'
                  ? 'peringatan'
                  : 'info'
          return <Badge nada={nada}>{nilai}</Badge>
        },
      },
      {
        accessorKey: 'entitas',
        header: 'Entitas',
        cell: (info) => {
          const nilai = info.getValue<string>()
          const id = info.row.original.entitas_id
          return (
            <span>
              {nilai}
              {id ? ` #${id}` : ''}
            </span>
          )
        },
      },
      {
        accessorKey: 'alamat_ip',
        header: 'Alamat IP',
        cell: (info) => info.getValue<string | null>() ?? '-',
      },
      {
        id: 'detail',
        header: 'Perubahan',
        enableSorting: false,
        cell: (info) => {
          const id = info.row.original.id
          const aktif = terbuka.includes(id)
          return (
            <div>
              <button
                type="button"
                onClick={() =>
                  setTerbuka((sebelumnya) =>
                    sebelumnya.includes(id)
                      ? sebelumnya.filter((item) => item !== id)
                      : [...sebelumnya, id],
                  )
                }
                aria-expanded={aktif}
                className="inline-flex items-center gap-1 rounded text-sm font-medium text-brand-700 hover:text-brand-900"
              >
                {aktif ? (
                  <ChevronDown className="size-4" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-4" aria-hidden="true" />
                )}
                {aktif ? 'Sembunyikan' : 'Lihat detail'}
              </button>

              {aktif ? (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Sebelum
                    </p>
                    <pre className="kartu-scroll max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                      {formatJson(info.row.original.data_lama)}
                    </pre>
                  </div>
                  <div>
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Sesudah
                    </p>
                    <pre className="kartu-scroll max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                      {formatJson(info.row.original.data_baru)}
                    </pre>
                  </div>
                </div>
              ) : null}
            </div>
          )
        },
      },
    ],
    [terbuka],
  )

  return (
    <div>
      <JudulHalaman
        judul="Jejak Audit"
        deskripsi="Riwayat seluruh perubahan data yang dilakukan pengguna aplikasi."
      />

      <Card judul="Log Audit" deskripsi="Urut berdasarkan waktu perubahan paling akhir.">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="filter-aksi" className="mb-1 block text-sm font-medium text-slate-700">
              Filter aksi
            </label>
            <select
              id="filter-aksi"
              value={aksi}
              onChange={(event) => {
                setAksi(event.target.value)
                setHalaman(1)
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {OPSI_AKSI.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-entitas" className="mb-1 block text-sm font-medium text-slate-700">
              Filter entitas
            </label>
            <select
              id="filter-entitas"
              value={entitas}
              onChange={(event) => {
                setEntitas(event.target.value)
                setHalaman(1)
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {OPSI_ENTITAS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {audit.isError ? (
          <Alert nada="bahaya" judul="Gagal memuat jejak audit" className="mb-4">
            {pesanGalat(audit.error)}
          </Alert>
        ) : null}

        {audit.isLoading ? (
          <TableSkeleton baris={8} kolom={6} />
        ) : (
          <DataTable
            data={audit.data?.data ?? []}
            columns={kolom}
            meta={audit.data?.meta}
            onHalaman={setHalaman}
            label="Log audit perubahan data"
            kosong={
              <EmptyState
                judul="Belum ada jejak audit"
                deskripsi="Tidak ada perubahan data yang tercatat pada filter ini."
                ikon={<ScrollText className="size-6" aria-hidden="true" />}
              />
            }
          />
        )}
      </Card>
    </div>
  )
}

/** Tampilkan nilai JSON audit dengan indentasi; null menjadi "-". */
function formatJson(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return '-'
  if (typeof nilai === 'string') return nilai
  try {
    return JSON.stringify(nilai, null, 2)
  } catch {
    return String(nilai)
  }
}

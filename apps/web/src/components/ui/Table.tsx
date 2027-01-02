import { useMemo, useState, type ReactNode } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { Search } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import { Input } from './Input'

export interface MetaTabel {
  total: number
  halaman: number
  per_halaman: number
}

export interface DataTableProps<T> {
  data: T[]
  columns: ColumnDef<T, unknown>[]
  /** Metadata paginasi sisi server. Bila diisi, paginasi ditampilkan. */
  meta?: MetaTabel
  onHalaman?: (halaman: number) => void
  /** Bila diisi, pengurutan dilakukan di server. Bila kosong, dihitung lokal. */
  onUrutkan?: (sorting: SortingState) => void
  sorting?: SortingState
  /** Teks pencarian; bila `onPencarian` diisi, kotak pencarian ditampilkan. */
  pencarian?: string
  onPencarian?: (nilai: string) => void
  placeholderPencarian?: string
  memuat?: boolean
  /** Konten saat tabel kosong. */
  kosong?: ReactNode
  className?: string
  /** Label aksesibilitas tabel. */
  label?: string
}

/**
 * Tabel data berbasis TanStack Table.
 *
 * - Pengurutan: di server bila `onUrutkan` diisi, selain itu dihitung lokal.
 * - Paginasi: selalu di server bila `meta` diisi.
 * - Pencarian: menyaring baris halaman ini (backend belum menyediakan parameter
 *   pencarian pada kontrak v1).
 */
export function DataTable<T>({
  data,
  columns,
  meta,
  onHalaman,
  onUrutkan,
  sorting = [],
  pencarian = '',
  onPencarian,
  placeholderPencarian = 'Cari data…',
  memuat = false,
  kosong,
  className,
  label = 'Tabel data',
}: DataTableProps<T>) {
  const [urutanLokal, setUrutanLokal] = useState<SortingState>([])

  const tabel = useReactTable({
    data,
    columns,
    state: {
      sorting: onUrutkan ? sorting : urutanLokal,
      globalFilter: pencarian,
    },
    manualSorting: Boolean(onUrutkan),
    manualPagination: Boolean(meta),
    globalFilterFn: 'includesString',
    onSortingChange: (perubahan) => {
      if (onUrutkan) return
      setUrutanLokal((sebelumnya) =>
        typeof perubahan === 'function' ? perubahan(sebelumnya) : perubahan,
      )
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const baris = tabel.getRowModel().rows
  const totalHalaman = meta ? Math.max(1, Math.ceil(meta.total / Math.max(1, meta.per_halaman))) : 1
  const bisaSebelumnya = Boolean(meta && meta.halaman > 1)
  const bisaBerikutnya = Boolean(meta && meta.halaman < totalHalaman)

  const jumlahBaris = useMemo(() => baris.length, [baris])

  return (
    <div className={cn('w-full', className)}>
      {onPencarian ? (
        <div className="relative mb-3 max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={pencarian}
            onChange={(event) => onPencarian(event.target.value)}
            placeholder={placeholderPencarian}
            aria-label="Cari data"
            className="pl-9"
          />
        </div>
      ) : null}

      <div className="kartu-scroll w-full overflow-x-auto">
        <table className="w-full min-w-full border-collapse text-sm">
          <caption className="sr-only">{label}</caption>
          <thead className="bg-slate-100/70">
            {tabel.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const bisaUrut = Boolean(header.column.getCanSort())
                  const urut = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        urut === 'asc'
                          ? 'ascending'
                          : urut === 'desc'
                            ? 'descending'
                            : bisaUrut
                              ? 'none'
                              : undefined
                      }
                      className="border-b border-slate-200 px-4 py-3 text-left font-semibold text-slate-700"
                    >
                      {header.isPlaceholder ? null : bisaUrut ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onUrutkan) {
                              onUrutkan([{ id: header.column.id, desc: urut === 'asc' }])
                            } else {
                              header.column.toggleSorting()
                            }
                          }}
                          className={cn(
                            'inline-flex items-center gap-1 rounded text-left transition-colors',
                            urut ? 'text-brand-700' : 'hover:text-brand-800',
                          )}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <span aria-hidden="true" className="text-xs">
                            {urut === 'asc' ? '▲' : urut === 'desc' ? '▼' : '↕'}
                          </span>
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {baris.map((barisItem) => (
              <tr key={barisItem.id} className="bg-white transition-colors hover:bg-brand-50/40">
                {barisItem.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3 align-middle text-slate-700">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
            {jumlahBaris === 0 && !memuat ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-500">
                  {kosong ?? 'Belum ada data.'}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {meta ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <p>
            Menampilkan {(meta.halaman - 1) * meta.per_halaman + (jumlahBaris > 0 ? 1 : 0)}–
            {(meta.halaman - 1) * meta.per_halaman + jumlahBaris} dari {meta.total} data
          </p>
          <div className="flex items-center gap-2">
            <Button
              varian="outline"
              ukuran="sm"
              disabled={!bisaSebelumnya}
              onClick={() => onHalaman?.(meta.halaman - 1)}
            >
              Sebelumnya
            </Button>
            <span className="px-1 text-slate-500">
              Halaman {meta.halaman} dari {totalHalaman}
            </span>
            <Button
              varian="outline"
              ukuran="sm"
              disabled={!bisaBerikutnya}
              onClick={() => onHalaman?.(meta.halaman + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

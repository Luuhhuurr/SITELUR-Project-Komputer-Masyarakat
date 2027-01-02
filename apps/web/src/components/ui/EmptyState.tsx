import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface EmptyStateProps {
  judul?: string
  deskripsi?: ReactNode
  aksi?: ReactNode
  ikon?: ReactNode
  className?: string
}

export function EmptyState({
  judul = 'Belum ada data',
  deskripsi,
  aksi,
  ikon,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-brand-200 bg-gradient-to-b from-brand-50/40 to-transparent px-6 py-12 text-center',
        className,
      )}
    >
      <div className="relative flex size-14 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-brand-100">
        <span aria-hidden="true" className="absolute -inset-2 -z-10 rounded-3xl bg-brand-100/50 blur-md" />
        {ikon ?? <Inbox className="size-6" aria-hidden="true" />}
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-800">{judul}</p>
      {deskripsi ? <p className="mt-1 max-w-md text-sm text-slate-500">{deskripsi}</p> : null}
      {aksi ? <div className="mt-4">{aksi}</div> : null}
    </div>
  )
}

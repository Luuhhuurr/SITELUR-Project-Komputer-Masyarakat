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
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-white text-slate-400 ring-1 ring-slate-200">
        {ikon ?? <Inbox className="size-6" aria-hidden="true" />}
      </div>
      <p className="mt-4 text-sm font-semibold text-slate-800">{judul}</p>
      {deskripsi ? <p className="mt-1 max-w-md text-sm text-slate-500">{deskripsi}</p> : null}
      {aksi ? <div className="mt-4">{aksi}</div> : null}
    </div>
  )
}

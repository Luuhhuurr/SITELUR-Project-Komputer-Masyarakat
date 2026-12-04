import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Judul kartu. */
  judul?: ReactNode
  /** Deskripsi singkat di bawah judul. */
  deskripsi?: ReactNode
  /** Aksi di sisi kanan judul. */
  aksi?: ReactNode
  /** Konten utama; bila diisi, judul dirender otomatis. */
  children?: ReactNode
  /** Class tambahan pada badan kartu (bukan wrapper). */
  className?: string
}

export function Card({ judul, deskripsi, aksi, children, className, ...props }: CardProps) {
  const adaHeader = Boolean(judul || deskripsi || aksi)

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white shadow-sm"
      {...props}
    >
      {adaHeader ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            {judul ? <h2 className="text-base font-semibold text-slate-900">{judul}</h2> : null}
            {deskripsi ? <p className="mt-0.5 text-sm text-slate-500">{deskripsi}</p> : null}
          </div>
          {aksi ? <div className="flex shrink-0 flex-wrap gap-2">{aksi}</div> : null}
        </div>
      ) : null}
      <div className={cn('p-5', className)}>{children}</div>
    </div>
  )
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-xl border border-slate-200 bg-white p-5 shadow-sm', className)}>
      <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200" />
      <div className="mt-3 h-8 w-2/3 animate-pulse rounded bg-slate-200" />
      <div className="mt-2 h-3 w-full animate-pulse rounded bg-slate-100" />
    </div>
  )
}

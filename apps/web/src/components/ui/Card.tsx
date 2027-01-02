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
  /** Class tambahan pada wrapper kartu. */
  className?: string
  /** Efek angkat saat diarahkan (hover). */
  interaktif?: boolean
}

export function Card({
  judul,
  deskripsi,
  aksi,
  children,
  className,
  interaktif = false,
  ...props
}: CardProps) {
  const adaHeader = Boolean(judul || deskripsi || aksi)

  return (
    <div
      className={cn('permukaan-kartu', interaktif && 'kartu-angkat', className)}
      {...props}
    >
      {adaHeader ? (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {judul ? <h2 className="text-base font-semibold tracking-tight text-slate-900">{judul}</h2> : null}
            {deskripsi ? <p className="mt-0.5 text-xs text-slate-500">{deskripsi}</p> : null}
          </div>
          {aksi ? <div className="flex shrink-0 flex-wrap gap-2">{aksi}</div> : null}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </div>
  )
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('permukaan-kartu p-5', className)}>
      <div className="animasi-gelombang h-4 w-1/3 rounded" />
      <div className="animasi-gelombang mt-3 h-8 w-2/3 rounded" />
      <div className="animasi-gelombang mt-2 h-3 w-full rounded" />
    </div>
  )
}

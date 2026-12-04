import { Link } from 'react-router-dom'
import { FileQuestion } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        <FileQuestion className="size-7" aria-hidden="true" />
      </span>
      <p className="mt-5 text-sm font-semibold uppercase tracking-widest text-brand-700">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Alamat yang Anda buka tidak tersedia. Periksa kembali tautan atau kembali ke dasbor.
      </p>
      <Link to="/" className="mt-6">
        <Button>Kembali ke Dasbor</Button>
      </Link>
    </div>
  )
}

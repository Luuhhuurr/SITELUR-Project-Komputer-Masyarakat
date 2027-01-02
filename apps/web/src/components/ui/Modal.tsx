import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface ModalProps {
  terbuka: boolean
  onTutup: () => void
  judul?: ReactNode
  deskripsi?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  /** Lebar maksimum dialog. */
  lebar?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const gayaLebar = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const

/** Selector elemen yang bisa menerima fokus di dalam dialog. */
const FOKUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({
  terbuka,
  onTutup,
  judul,
  deskripsi,
  children,
  footer,
  lebar = 'md',
  className,
}: ModalProps) {
  const refDialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!terbuka) return

    // Elemen yang fokus sebelum dialog dibuka dikembalikan fokusnya saat ditutup.
    const sebelumnyaFokus = document.activeElement as HTMLElement | null

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onTutup()
        return
      }

      if (event.key !== 'Tab') return

      // Focus trap: fokus tidak boleh keluar dari dialog.
      const dialog = refDialog.current
      if (!dialog) return
      const bisaFokus = Array.from(dialog.querySelectorAll<HTMLElement>(FOKUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      )
      if (bisaFokus.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const pertama = bisaFokus[0]
      const terakhir = bisaFokus[bisaFokus.length - 1]
      const aktif = document.activeElement as HTMLElement | null

      if (event.shiftKey && (aktif === pertama || aktif === dialog)) {
        event.preventDefault()
        terakhir.focus()
      } else if (!event.shiftKey && aktif === terakhir) {
        event.preventDefault()
        pertama.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    const overflowAsli = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Fokus diarahkan ke dialog agar keyboard user tidak terlempar ke latar.
    refDialog.current?.focus()

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = overflowAsli
      sebelumnyaFokus?.focus?.()
    }
  }, [terbuka, onTutup])

  if (!terbuka) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[3px]"
        onClick={onTutup}
        aria-hidden="true"
      />
      <div
        ref={refDialog}
        role="dialog"
        aria-modal="true"
        aria-label={typeof judul === 'string' ? judul : 'Dialog'}
        tabIndex={-1}
        className={cn(
          'animasi-masuk relative z-10 w-full rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl',
          gayaLebar[lebar],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            {judul ? <h2 className="text-base font-semibold text-slate-900">{judul}</h2> : null}
            {deskripsi ? <p className="mt-0.5 text-sm text-slate-500">{deskripsi}</p> : null}
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup dialog"
            className="-m-1 rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}

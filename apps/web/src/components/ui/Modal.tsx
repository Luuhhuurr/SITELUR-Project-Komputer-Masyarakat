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

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onTutup()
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
    }
  }, [terbuka, onTutup])

  if (!terbuka) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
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
          'relative z-10 w-full rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl',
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

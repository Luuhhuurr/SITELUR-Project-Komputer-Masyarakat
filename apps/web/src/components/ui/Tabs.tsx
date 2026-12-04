import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface TabItem {
  id: string
  label: string
  ikon?: ReactNode
  /** Badge jumlah (mis. pesanan menunggu). */
  jumlah?: number
}

export interface TabsProps {
  items: TabItem[]
  aktif: string
  onGanti: (id: string) => void
  className?: string
  /** Label grup tab untuk pembaca layar. */
  label?: string
}

export function Tabs({ items, aktif, onGanti, className, label = 'Navigasi tab' }: TabsProps) {
  const idGrup = useId()

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('kartu-scroll flex gap-1 overflow-x-auto border-b border-slate-200', className)}
    >
      {items.map((item) => {
        const terpilih = item.id === aktif
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${idGrup}-tab-${item.id}`}
            aria-selected={terpilih}
            aria-controls={`${idGrup}-panel-${item.id}`}
            onClick={() => onGanti(item.id)}
            className={cn(
              '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
              terpilih
                ? 'border-brand-600 text-brand-800'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700',
            )}
          >
            {item.ikon}
            {item.label}
            {item.jumlah !== undefined && item.jumlah > 0 ? (
              <span className="rounded-full bg-aksen-100 px-1.5 py-0.5 text-xs font-semibold text-aksen-800">
                {item.jumlah}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export interface TabPanelProps {
  id: string
  tabId: string
  children?: ReactNode
  className?: string
}

export function TabPanel({ id, tabId, children, className }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={`${id}-panel-${tabId}`}
      aria-labelledby={`${id}-tab-${tabId}`}
      tabIndex={0}
      className={cn('pt-4 focus-visible:outline-2 focus-visible:outline-brand-600', className)}
    >
      {children}
    </div>
  )
}

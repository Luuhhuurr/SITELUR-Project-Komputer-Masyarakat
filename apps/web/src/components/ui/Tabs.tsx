import { createContext, useContext, useId, type ReactNode } from 'react'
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

/**
 * Id grup tab dipakai bersama oleh `Tabs` dan `TabPanel` agar atribut
 * `aria-controls` serta `aria-labelledby` saling menunjuk elemen yang benar.
 */
const KonteksTabs = createContext<string | null>(null)

export function Tabs({ items, aktif, onGanti, className, label = 'Navigasi tab' }: TabsProps) {
  const idGrup = useId()

  return (
    <KonteksTabs.Provider value={idGrup}>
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
              tabIndex={terpilih ? 0 : -1}
              onClick={() => onGanti(item.id)}
              className={cn(
                '-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-all duration-200',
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
    </KonteksTabs.Provider>
  )
}

export interface TabPanelProps {
  /** Id tab yang ditampilkan oleh panel ini. */
  tabId: string
  children?: ReactNode
  className?: string
}

export function TabPanel({ tabId, children, className }: TabPanelProps) {
  const idGrup = useContext(KonteksTabs)

  // Di luar `Tabs`, id grup tidak ada; panel tetap dirender tanpa rujukan ARIA.
  if (idGrup === null) {
    return <div className={cn('pt-4', className)}>{children}</div>
  }

  return (
    <div
      role="tabpanel"
      id={`${idGrup}-panel-${tabId}`}
      aria-labelledby={`${idGrup}-tab-${tabId}`}
      tabIndex={0}
      className={cn('pt-4 focus-visible:outline-2 focus-visible:outline-brand-600', className)}
    >
      {children}
    </div>
  )
}

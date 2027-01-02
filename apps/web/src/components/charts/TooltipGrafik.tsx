import type { TooltipProps } from 'recharts'

/** Tooltip grafik dengan gaya SITELUR (kartu terang, aksen brand, angka rapi). */
export function TooltipGrafik({
  active,
  payload,
  label,
  labelFormatter,
  formatter,
}: TooltipProps<number, string>) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="min-w-40 rounded-xl border border-brand-100 bg-white/95 px-3 py-2.5 shadow-lg shadow-brand-900/10 backdrop-blur-sm">
      {label !== undefined ? (
        <p className="mb-1.5 border-b border-slate-100 pb-1.5 text-xs font-semibold text-slate-700">
          {labelFormatter ? labelFormatter(label, payload) : String(label)}
        </p>
      ) : null}
      <ul className="space-y-1">
        {payload.map((entri, indeks) => {
          const nama = String(entri.name ?? '')
          const nilai = formatter
            ? formatter(entri.value as number, nama, entri, indeks, payload)
            : entri.value
          return (
            <li key={`${nama}-${indeks}`} className="flex items-center justify-between gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-500">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ background: entri.color || entri.stroke || 'var(--color-brand-500)' }}
                />
                {nama}
              </span>
              <span className="font-semibold text-slate-900">{Array.isArray(nilai) ? nilai[0] : nilai}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

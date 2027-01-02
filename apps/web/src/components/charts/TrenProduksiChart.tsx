import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatAngka, formatDesimal, formatTanggalPendek } from '@/lib/format'
import type { TitikTren } from '@/types/api'
import { TooltipGrafik } from './TooltipGrafik'

export interface TrenProduksiChartProps {
  data: TitikTren[]
  /** Tinggi grafik dalam piksel. */
  tinggi?: number
}

/**
 * Grafik garis produksi harian: jumlah butir dan rata-rata bergerak 7 hari.
 *
 * Warna memakai variabel token `--color-*` dari `@theme` Tailwind agar
 * konsisten dengan palet aplikasi.
 */
export function TrenProduksiChart({ data, tinggi = 280 }: TrenProduksiChartProps) {
  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500"
        style={{ height: tinggi }}
      >
        Belum ada data produksi pada rentang ini.
      </div>
    )
  }

  const ringkasan = `Grafik tren produksi harian berisi ${data.length} titik data.`

  return (
    <div>
      <div style={{ height: tinggi }} role="img" aria-label={ringkasan}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200)" vertical={false} />
            <XAxis
              dataKey="tanggal"
              tickFormatter={formatTanggalPendek}
              tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
              minTickGap={16}
              stroke="var(--color-slate-300)"
            />
            <YAxis
              tickFormatter={formatAngka}
              tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
              stroke="var(--color-slate-300)"
              width={56}
            />
            <Tooltip
              cursor={{ stroke: 'var(--color-brand-400)', strokeWidth: 1.5, strokeDasharray: '4 4' }}
              content={
                <TooltipGrafik
                  labelFormatter={(label) => `Tanggal: ${label}`}
                  formatter={(nilai, nama) => {
                    const angka = typeof nilai === 'number' ? nilai : Number(nilai)
                    if (nama === 'Rata-rata 7 hari') return [formatDesimal(angka), nama]
                    return [formatAngka(angka), nama]
                  }}
                />
              }
            />
            <Legend wrapperStyle={{ fontSize: '0.8125rem' }} />
            <Line
              type="monotone"
              dataKey="butir"
              name="Jumlah butir"
              stroke="var(--color-brand-600)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
              animationDuration={650}
            />
            <Line
              type="monotone"
              dataKey="rata_berjalan_7"
              name="Rata-rata 7 hari"
              stroke="var(--color-aksen-600)"
              strokeWidth={2.5}
              strokeDasharray="5 4"
              dot={false}
              connectNulls
              animationDuration={650}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="sr-only">{ringkasan}</p>
    </div>
  )
}

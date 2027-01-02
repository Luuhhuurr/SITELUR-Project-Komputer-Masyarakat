import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatAngka, formatDesimal, formatPersen, formatTanggalPendek } from '@/lib/format'
import type { TitikProduksiGrafik } from '@/types/api'
import { TooltipGrafik } from './TooltipGrafik'

export interface ProduksiChartProps {
  data: TitikProduksiGrafik[]
  /** Tinggi grafik dalam piksel. */
  tinggi?: number
  memuat?: boolean
  /** Dipanggil saat pengguna mengklik batang suatu hari. */
  onPilihTitik?: (titik: TitikProduksiGrafik) => void
  /** Tanggal yang sedang dipilih untuk menyorot batang. */
  tanggalTerpilih?: string
}

/** Grafik produksi harian: batang jumlah butir + garis produktivitas (%). */
export function ProduksiChart({
  data,
  tinggi = 280,
  memuat = false,
  onPilihTitik,
  tanggalTerpilih,
}: ProduksiChartProps) {
  if (!memuat && data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500"
        style={{ height: tinggi }}
      >
        Belum ada data produksi pada rentang ini.
      </div>
    )
  }

  const totalButir = data.reduce((jumlah, titik) => jumlah + titik.butir, 0)
  const totalKg = data.reduce((jumlah, titik) => jumlah + titik.kg, 0)
  const rataProduktivitas =
    data.length > 0 ? data.reduce((jumlah, titik) => jumlah + titik.produktivitas_pct, 0) / data.length : 0

  return (
    <div style={{ height: tinggi }}>
      <p className="sr-only">
        Grafik produksi harian berisi {data.length} titik data. Total produksi {formatAngka(totalButir)} butir
        atau {formatDesimal(totalKg)} kilogram, dengan rata-rata produktivitas{' '}
        {formatPersen(rataProduktivitas, 2)}.
      </p>
      <div style={{ height: tinggi }} aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
            <defs>
              <linearGradient id="sitelur-grad-butir" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200)" vertical={false} />
            <XAxis
              dataKey="tanggal"
              tickFormatter={formatTanggalPendek}
              tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
              minTickGap={16}
              stroke="var(--color-slate-300)"
            />
            <YAxis
              yAxisId="butir"
              tickFormatter={formatAngka}
              tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
              stroke="var(--color-slate-300)"
              width={56}
            />
            <YAxis
              yAxisId="produktivitas"
              orientation="right"
              tickFormatter={(nilai: number) => `${formatAngka(nilai)}%`}
              tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
              stroke="var(--color-slate-300)"
              width={48}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-brand-100)', opacity: 0.45, radius: 6 }}
              content={
                <TooltipGrafik
                  labelFormatter={(label) => `Tanggal: ${label}`}
                  formatter={(nilai: number, nama: string) => {
                    if (nama === 'Jumlah butir') return [formatAngka(nilai), nama]
                    if (nama === 'Produktivitas') return [formatPersen(nilai), nama]
                    return [formatDesimal(nilai), nama]
                  }}
                />
              }
            />
            <Legend wrapperStyle={{ fontSize: '0.8125rem' }} />
            <Bar
              yAxisId="butir"
              dataKey="butir"
              name="Jumlah butir"
              fill="url(#sitelur-grad-butir)"
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
              animationDuration={650}
              onClick={onPilihTitik ? (entri: unknown) => {
                const payload = (entri as { payload?: TitikProduksiGrafik }).payload
                if (payload) onPilihTitik(payload)
              } : undefined}
            >
              {data.map((titik) => (
                <Cell
                  key={titik.tanggal}
                  fill={titik.tanggal === tanggalTerpilih ? '#f59e0b' : 'url(#sitelur-grad-butir)'}
                />
              ))}
            </Bar>
            <Line
              yAxisId="produktivitas"
              type="monotone"
              dataKey="produktivitas_pct"
              name="Produktivitas"
              stroke="#d97706"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: '#f59e0b', stroke: '#ffffff', strokeWidth: 2 }}
              animationDuration={650}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

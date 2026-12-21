import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatAngka, formatDesimal, formatPersen, formatTanggalPendek } from '@/lib/format'
import type { TitikProduksiGrafik } from '@/types/api'

export interface ProduksiChartProps {
  data: TitikProduksiGrafik[]
  /** Tinggi grafik dalam piksel. */
  tinggi?: number
  memuat?: boolean
}

/** Grafik produksi harian: batang jumlah butir + garis produktivitas (%). */
export function ProduksiChart({ data, tinggi = 280, memuat = false }: ProduksiChartProps) {
  if (!memuat && data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500"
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
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="tanggal"
            tickFormatter={formatTanggalPendek}
            tick={{ fontSize: 12, fill: '#64748b' }}
            minTickGap={16}
            stroke="#cbd5e1"
          />
          <YAxis
            yAxisId="butir"
            tickFormatter={formatAngka}
            tick={{ fontSize: 12, fill: '#64748b' }}
            stroke="#cbd5e1"
            width={56}
          />
          <YAxis
            yAxisId="produktivitas"
            orientation="right"
            tickFormatter={(nilai: number) => `${formatAngka(nilai)}%`}
            tick={{ fontSize: 12, fill: '#64748b' }}
            stroke="#cbd5e1"
            width={48}
          />
          <Tooltip
            formatter={(nilai: number, nama: string) => {
              if (nama === 'Jumlah butir') return [formatAngka(nilai), nama]
              if (nama === 'Produktivitas') return [formatPersen(nilai), nama]
              return [formatDesimal(nilai), nama]
            }}
            labelFormatter={(label: string) => `Tanggal: ${label}`}
            contentStyle={{ borderRadius: '0.5rem', fontSize: '0.8125rem' }}
          />
          <Legend wrapperStyle={{ fontSize: '0.8125rem' }} />
          <Bar
            yAxisId="butir"
            dataKey="butir"
            name="Jumlah butir"
            fill="#059669"
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
          />
          <Line
            yAxisId="produktivitas"
            type="monotone"
            dataKey="produktivitas_pct"
            name="Produktivitas"
            stroke="#d97706"
            strokeWidth={2}
            dot={false}
          />
        </BarChart>
      </ResponsiveContainer>
      </div>
    </div>
  )
}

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
import { formatAngka, formatKg, formatRupiah, formatTanggalPendek } from '@/lib/format'
import type { OmzetHarian, RekapBulananPenjualan } from '@/types/api'
import { TooltipGrafik } from './TooltipGrafik'

export type SumberOmzet = 'harian' | 'bulanan'

export interface OmzetChartProps {
  /** Data omzet harian (tanggal) atau bulanan (bulan). */
  data: OmzetHarian[] | RekapBulananPenjualan[]
  sumber?: SumberOmzet
  tinggi?: number
  memuat?: boolean
}

/** Grafik omzet: batang omzet (Rp) + garis berat terjual (kg). */
export function OmzetChart({
  data,
  sumber = 'harian',
  tinggi = 280,
  memuat = false,
}: OmzetChartProps) {
  const labelFormatter = (nilai: unknown): string =>
    sumber === 'harian' ? formatTanggalPendek(String(nilai)) : String(nilai)

  if (!memuat && data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500"
        style={{ height: tinggi }}
      >
        Belum ada data omzet pada rentang ini.
      </div>
    )
  }

  const totalOmzet = data.reduce((jumlah, item) => jumlah + item.omzet, 0)
  const totalKg = data.reduce((jumlah, item) => jumlah + item.kg, 0)

  return (
    <div style={{ height: tinggi }}>
      <p className="sr-only">
        Grafik omzet penjualan berisi {data.length} titik data. Total omzet {formatRupiah(totalOmzet)}{' '}
        dengan berat terjual {formatKg(totalKg)}.
      </p>
      <div style={{ height: tinggi }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data as OmzetHarian[]} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
          <defs>
            <linearGradient id="sitelur-grad-omzet" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-slate-200)" vertical={false} />
          <XAxis
            dataKey={sumber === 'harian' ? 'tanggal' : 'bulan'}
            tickFormatter={labelFormatter}
            tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
            minTickGap={16}
            stroke="var(--color-slate-300)"
          />
          <YAxis
            yAxisId="omzet"
            tickFormatter={(nilai: number) => formatAngka(nilai)}
            tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
            stroke="var(--color-slate-300)"
            width={72}
          />
          <YAxis
            yAxisId="kg"
            orientation="right"
            tickFormatter={(nilai: number) => formatAngka(nilai)}
            tick={{ fontSize: 12, fill: 'var(--color-slate-500)' }}
            stroke="var(--color-slate-300)"
            width={52}
          />
          <Tooltip
            cursor={{ fill: 'var(--color-brand-100)', opacity: 0.45, radius: 6 }}
            content={
              <TooltipGrafik
                labelFormatter={(label) => `Periode: ${label}`}
                formatter={(nilai: number, nama: string) => {
                  if (nama === 'Omzet') return [formatRupiah(nilai), nama]
                  if (nama === 'Berat terjual') return [formatKg(nilai), nama]
                  return [formatAngka(nilai), nama]
                }}
              />
            }
          />
          <Legend wrapperStyle={{ fontSize: '0.8125rem' }} />
          <Bar
            yAxisId="omzet"
            dataKey="omzet"
            name="Omzet"
            fill="url(#sitelur-grad-omzet)"
            radius={[6, 6, 0, 0]}
            maxBarSize={40}
            animationDuration={650}
          />
          <Line
            yAxisId="kg"
            type="monotone"
            dataKey="kg"
            name="Berat terjual"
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

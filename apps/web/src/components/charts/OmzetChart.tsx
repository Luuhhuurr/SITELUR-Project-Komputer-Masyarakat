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
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey={sumber === 'harian' ? 'tanggal' : 'bulan'}
            tickFormatter={labelFormatter}
            tick={{ fontSize: 12, fill: '#64748b' }}
            minTickGap={16}
            stroke="#cbd5e1"
          />
          <YAxis
            yAxisId="omzet"
            tickFormatter={(nilai: number) => formatAngka(nilai)}
            tick={{ fontSize: 12, fill: '#64748b' }}
            stroke="#cbd5e1"
            width={72}
          />
          <YAxis
            yAxisId="kg"
            orientation="right"
            tickFormatter={(nilai: number) => formatAngka(nilai)}
            tick={{ fontSize: 12, fill: '#64748b' }}
            stroke="#cbd5e1"
            width={52}
          />
          <Tooltip
            formatter={(nilai: number, nama: string) => {
              if (nama === 'Omzet') return [formatRupiah(nilai), nama]
              if (nama === 'Berat terjual') return [formatKg(nilai), nama]
              return [formatAngka(nilai), nama]
            }}
            labelFormatter={(label: string) => `Periode: ${label}`}
            contentStyle={{ borderRadius: '0.5rem', fontSize: '0.8125rem' }}
          />
          <Legend wrapperStyle={{ fontSize: '0.8125rem' }} />
          <Bar
            yAxisId="omzet"
            dataKey="omzet"
            name="Omzet"
            fill="#047857"
            radius={[4, 4, 0, 0]}
            maxBarSize={40}
          />
          <Line
            yAxisId="kg"
            type="monotone"
            dataKey="kg"
            name="Berat terjual"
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

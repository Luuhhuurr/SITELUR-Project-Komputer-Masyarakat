import {
  Egg,
  FileBarChart,
  LayoutDashboard,
  Package,
  ScrollText,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { Peran } from '@/types/api'

export interface ItemMenu {
  ke: string
  label: string
  keterangan: string
  ikon: typeof LayoutDashboard
  peran?: Peran[]
  akhir?: boolean
}

export const MENU: ItemMenu[] = [
  {
    ke: '/',
    label: 'Dasbor',
    keterangan: 'Ringkasan kondisi operasional',
    ikon: LayoutDashboard,
    akhir: true,
  },
  { ke: '/produksi', label: 'Produksi', keterangan: 'Catat telur harian & populasi', ikon: Egg },
  { ke: '/persediaan', label: 'Persediaan', keterangan: 'Saldo stok & buku besar', ikon: Package },
  { ke: '/penjualan', label: 'Penjualan', keterangan: 'Pesanan & realisasi omzet', ikon: ShoppingCart },
  { ke: '/laporan', label: 'Laporan', keterangan: 'Rekap & ekspor CSV', ikon: FileBarChart },
  { ke: '/analitik', label: 'Analitik', keterangan: 'Tren, proyeksi & skor kesehatan', ikon: TrendingUp },
  {
    ke: '/pengguna',
    label: 'Pengguna',
    keterangan: 'Kelola akun & hak akses',
    ikon: Users,
    peran: ['pengurus', 'admin'],
  },
  {
    ke: '/audit',
    label: 'Jejak Audit',
    keterangan: 'Riwayat perubahan sistem',
    ikon: ScrollText,
    peran: ['pengurus', 'admin'],
  },
]

/** Label rute untuk breadcrumb ringkas di header. */
export function labelRute(pathname: string): string {
  const cocok = MENU.find((item) => (item.akhir ? pathname === item.ke : pathname.startsWith(item.ke)))
  return cocok?.label ?? 'Halaman'
}

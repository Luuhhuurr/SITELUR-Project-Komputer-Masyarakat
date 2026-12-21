/**
 * Helper format tampilan Bahasa Indonesia.
 *
 * Seluruh angka memakai `Intl.NumberFormat('id-ID')` (pemisah ribuan titik,
 * desimal koma). Tanggal memakai date-fns dengan locale `id`.
 */
import { format, parseISO, isValid } from 'date-fns'
import { id as localeId } from 'date-fns/locale'

const formatterAngka = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const formatterAngkaDesimal = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
})

const formatterRupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const formatterKg = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})

/** Angka bulat dengan pemisah ribuan, mis. `35.400`. */
export function formatAngka(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return '0'
  return formatterAngka.format(nilai)
}

/** Angka desimal (maks. 3 desimal), mis. `73,500`. */
export function formatDesimal(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return '0'
  return formatterAngkaDesimal.format(nilai)
}

/** Nominal rupiah, mis. `Rp 1.250.000`. */
export function formatRupiah(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return 'Rp 0'
  return formatterRupiah.format(nilai).replace(/\s/g, ' ')
}

/** Berat kilogram dengan tiga desimal, mis. `12,500 kg`. */
export function formatKg(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return '0,000 kg'
  return `${formatterKg.format(nilai)} kg`
}

/** Persentase dengan satu desimal, mis. `59,0%`. */
export function formatPersen(nilai: number | null | undefined, desimal = 1): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return '0%'
  return `${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: desimal,
  }).format(nilai)}%`
}

/** Skor 0–100 dengan satu desimal, mis. `78,4`. */
export function formatSkor(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return '0'
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(nilai)
}

/**
 * Tanggal `YYYY-MM-DD` atau ISO-8601 menjadi `dd MMM yyyy` (mis. `24 Nov 2026`).
 * Input dengan jam tidak menambahkan jam pada hasil.
 */
export function formatTanggal(nilai: string | null | undefined): string {
  if (!nilai) return '-'
  const parsed = parseTanggal(nilai)
  if (!parsed) return '-'
  return format(parsed, 'dd MMM yyyy', { locale: localeId })
}

/** Tanggal ringkas `dd MMM` (mis. `24 Nov`). */
export function formatTanggalPendek(nilai: string | null | undefined): string {
  if (!nilai) return '-'
  const parsed = parseTanggal(nilai)
  if (!parsed) return '-'
  return format(parsed, 'dd MMM', { locale: localeId })
}

/** Tanggal + waktu `dd MMM yyyy, HH.mm`. */
export function formatTanggalWaktu(nilai: string | null | undefined): string {
  if (!nilai) return '-'
  const parsed = parseTanggal(nilai)
  if (!parsed) return '-'
  return format(parsed, "dd MMM yyyy, HH.mm", { locale: localeId })
}

/** Bulan `YYYY-MM` menjadi nama bulan + tahun, mis. `November 2026`. */
export function formatBulan(nilai: string | null | undefined): string {
  if (!nilai) return '-'
  const parsed = parseTanggal(`${nilai}-01`)
  if (!parsed) return nilai
  return format(parsed, 'MMMM yyyy', { locale: localeId })
}

/** Nilai angka dari input form yang boleh kosong. */
export function formatInputAngka(nilai: number | null | undefined): string {
  if (nilai === null || nilai === undefined || Number.isNaN(nilai)) return ''
  return String(nilai)
}

/** Tanggal hari ini dalam format `YYYY-MM-DD` (waktu lokal). */
export function hariIni(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

/** Tambahkan sejumlah hari ke tanggal `YYYY-MM-DD`. */
export function tambahHari(tanggal: string, jumlah: number): string {
  const parsed = parseTanggal(tanggal)
  if (!parsed) return tanggal
  const hasil = new Date(parsed)
  hasil.setDate(hasil.getDate() + jumlah)
  return format(hasil, 'yyyy-MM-dd')
}

/** Awal bulan berjalan `YYYY-MM-01`. */
export function awalBulanIni(): string {
  return format(new Date(), 'yyyy-MM-01')
}

/** Akhir bulan berjalan `YYYY-MM-DD`. */
export function akhirBulanIni(): string {
  const sekarang = new Date()
  return format(sekarang, 'yyyy-MM-dd')
}

function parseTanggal(nilai: string): Date | null {
  // Tanggal polos `YYYY-MM-DD` diurai sebagai waktu lokal agar tidak bergeser zona waktu.
  const polos = /^\d{4}-\d{2}-\d{2}$/.test(nilai)
  const parsed = polos ? parseISO(`${nilai}T00:00:00`) : parseISO(nilai)
  return isValid(parsed) ? parsed : null
}

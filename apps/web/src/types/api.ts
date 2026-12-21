/**
 * Tipe API SITELUR.
 *
 * Cerminan dari shared/CONTRACT.md (sumber kebenaran bersama backend & frontend).
 * Angka desimal (kg, rupiah) dikirim sebagai number, bukan string.
 */

export type Peran = 'petugas' | 'pengurus' | 'admin'

/** Nilai JSON apa pun yang dapat-disimpan pada jejak audit. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export type JenisLedger = 'saldo_awal' | 'masuk' | 'keluar' | 'koreksi'

export type StatusPesanan = 'draft' | 'menunggu' | 'diserahkan' | 'lunas' | 'batal'

export type StatusKoreksi = 'usulan' | 'diterima' | 'ditolak' | 'dibatalkan'

export interface PenggunaRingkas {
  id: number
  nama: string
}

export interface Pengguna extends PenggunaRingkas {
  username: string
  nama_pengguna: string
  peran: Peran
  aktif: boolean
  dibuat_pada: string
}

export interface ProfilPengguna {
  id: number
  username: string
  nama_pengguna: string
  peran: Peran
}

export interface MetaPaginasi {
  total: number
  halaman: number
  per_halaman: number
}

export interface ApiError {
  kode: string
  pesan: string
  detail?: Record<string, string[]>
}

export interface LoginRequest {
  username: string
  kata_sandi: string
}

export interface LoginResponse {
  token: string
  token_type: 'bearer'
  expires_in: number
  user: ProfilPengguna
}

export interface Populasi {
  id: number
  tanggal: string
  jumlah_ayam: number
  catatan: string | null
  dicatat_oleh: PenggunaRingkas
  dibuat_pada: string
}

export interface Produksi {
  id: number
  tanggal: string
  jumlah_butir: number
  berat_total_kg: number
  berat_rusak_kg: number
  berat_layak_jual_kg: number
  populasi_ayam: number
  produktivitas_pct: number
  catatan: string | null
  dicatat_oleh: PenggunaRingkas
  dibuat_pada: string
  diperbarui_pada: string
  stok_setelah?: number
}

export interface EntriLedger {
  id: number
  tanggal: string
  jenis: JenisLedger
  ref_tipe: string | null
  ref_id: number | null
  delta_kg: number
  saldo_setelah: number
  keterangan: string | null
  dicatat_oleh: PenggunaRingkas
  dibuat_pada: string
}

export interface Koreksi {
  id: number
  tanggal: string
  stok_fisik_kg: number
  saldo_sistem_kg: number
  selisih_kg: number
  alasan: string
  status: StatusKoreksi
  alasan_penolakan: string | null
  usulan_oleh: PenggunaRingkas
  disetujui_oleh: PenggunaRingkas | null
  dibuat_pada: string
  diproses_pada: string | null
}

export interface RingkasanStok {
  saldo_kg: number
  tanggal_terakhir: string | null
}

export interface Pesanan {
  id: number
  kode: string
  tanggal_pesanan: string
  tanggal_perkiraan: string | null
  pelanggan_kode: string | null
  berat_pesanan_kg: number
  harga_per_kg: number
  total: number
  status: StatusPesanan
  catatan: string | null
  dibuat_oleh: PenggunaRingkas
  dibuat_pada: string
  realisasi: Penjualan[]
}

export interface Penjualan {
  id: number
  tanggal: string
  pesanan_id: number | null
  berat_diserahkan_kg: number
  harga_per_kg: number
  total: number
  catatan: string | null
  dibuat_oleh: PenggunaRingkas
  dibuat_pada: string
  stok_setelah?: number
}

export interface RingkasanDashboard {
  populasi_ayam: number
  populasi_tanggal: string | null
  produksi_30_hari: { butir: number; kg: number; hari_tercatat: number }
  produktivitas_pct: number
  stok_kg: number
  omzet_30_hari: number
  omzet_bulan_ini: number
  pesanan_menunggu: number
  koreksi_menunggu: number
}

export interface TitikProduksiGrafik {
  tanggal: string
  butir: number
  kg: number
  produktivitas_pct: number
}

export interface RekapBulananPersediaan {
  bulan: string
  masuk_kg: number
  keluar_kg: number
  koreksi_kg: number
  saldo_akhir_kg: number
}

export interface RingkasanPersediaan {
  saldo_awal_kg: number
  total_masuk_kg: number
  total_keluar_kg: number
  total_koreksi_kg: number
  saldo_akhir_kg: number
  per_bulan: RekapBulananPersediaan[]
}

export interface RekapBulananProduksi {
  bulan: string
  butir: number
  kg: number
  rusak_kg: number
  rata_produktivitas_pct: number
  hari_tercatat: number
}

export interface LaporanProduksi {
  total_butir: number
  total_kg: number
  total_rusak_kg: number
  rata_rata_produktivitas_pct: number
  hari_tercatat: number
  total_hari: number
  per_bulan: RekapBulananProduksi[]
}

export interface RekapBulananPenjualan {
  bulan: string
  omzet: number
  kg: number
  transaksi: number
}

export interface LaporanPenjualan {
  total_omzet: number
  total_kg: number
  jumlah_transaksi: number
  per_bulan: RekapBulananPenjualan[]
}

export interface OmzetHarian {
  tanggal: string
  omzet: number
  kg: number
}

export interface LaporanOmzet {
  total_omzet: number
  total_kg: number
  jumlah_transaksi: number
  harian: OmzetHarian[]
}

export interface LaporanKelengkapan {
  total_hari: number
  hari_tercatat: number
  persentase: number
  hari_kosong: string[]
}

export interface AuditLog {
  id: number
  pengguna: PenggunaRingkas | null
  aksi: string
  entitas: string
  entitas_id: number | null
  data_lama: JsonValue | null
  data_baru: JsonValue | null
  alamat_ip: string | null
  dibuat_pada: string
}

export interface AlasanKoreksi {
  kode: string
  label: string
}

export interface HealthStatus {
  status: 'ok' | 'degraded'
  versi: string
  database: 'ok' | 'error'
}

// ---------------------------------------------------------------------------
// Analitik
// ---------------------------------------------------------------------------

/** Rentang tanggal yang dianalisis beserta cakupan hari efektifnya. */
export interface PeriodeAnalitik {
  dari: string
  sampai: string
  total_hari: number
  hari_tercatat: number
}

/** Satu titik deret produksi harian. */
export interface TitikTren {
  tanggal: string
  butir: number
  kg: number
  /** Rata-rata bergerak 7 hari; null bila periode belum cukup panjang. */
  rata_berjalan_7: number | null
}

/** Ringkasan produksi beserta trennya dibanding periode sebelumnya. */
export interface AnalitikProduksi {
  total_butir: number
  total_kg: number
  rata_butir_harian: number
  rata_kg_harian: number
  /** Perubahan persentase rata-rata harian; null bila periode sebelumnya nol. */
  perubahan_pct: number | null
  /** `naik`, `turun`, atau `stabil`. */
  arah_tren: string
  titik: TitikTren[]
}

/** Kondisi stok saat ini beserta proyeksi kehabisan stok. */
export interface AnalitikStok {
  saldo_kg: number
  kg_masuk_harian: number
  kg_keluar_harian: number
  /** Estimasi hari stok menutupi kebutuhan; null bila stok diperkirakan tidak habis. */
  hari_pasok: number | null
  perkiraan_habis_pada: string | null
  /** `aman`, `waspada`, atau `kritis`. */
  status: string
}

/** Hari produksi yang menyimpang jauh dari median harian. */
export interface Anomali {
  tanggal: string
  /** `produksi_di_atas_normal` atau `produksi_di_bawah_normal`. */
  jenis: string
  nilai: number
  deviasi: number
  keterangan: string | null
  kg: number
}

/** Kelengkapan pencatatan produksi pada periode tersebut. */
export interface AnalitikKelengkapan {
  persentase: number
  hari_tercatat: number
  total_hari: number
  hari_kosong: string[]
}

/** Satu komponen skor kesehatan usaha beserta bobotnya. */
export interface KomponenSkor {
  nama: string
  skor: number
  bobot: number
  catatan: string | null
}

/** Skor kesehatan gabungan beserta rincian komponennya. */
export interface AnalitikKesehatan {
  skor: number
  /** `baik`, `waspada`, atau `kritis`. */
  mutu: string
  komponen: KomponenSkor[]
}

/** Payload lengkap endpoint `GET /analitik/insight`. */
export interface InsightAnalitik {
  periode: PeriodeAnalitik
  produksi: AnalitikProduksi
  stok: AnalitikStok
  anomali: Anomali[]
  kelengkapan: AnalitikKelengkapan
  kesehatan: AnalitikKesehatan
}

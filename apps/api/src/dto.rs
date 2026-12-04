//! Struktur data masuk (request) dan keluar (response).
//!
//! Semua angka desimal dikirim sebagai `number` JSON, bukan string.

use chrono::{NaiveDate, DateTime, Utc};
use serde::{Deserialize, Serialize};

// ---------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub kata_sandi: String,
}

#[derive(Debug, Deserialize)]
pub struct UbahSandiRequest {
    pub kata_sandi_lama: String,
    pub kata_sandi_baru: String,
}

#[derive(Debug, Deserialize)]
pub struct BuatPenggunaRequest {
    pub username: String,
    pub nama_pengguna: String,
    pub kata_sandi: String,
    pub peran: String,
}

#[derive(Debug, Deserialize)]
pub struct UbahPenggunaRequest {
    pub nama_pengguna: Option<String>,
    pub peran: Option<String>,
    pub aktif: Option<bool>,
}

#[derive(Debug, Deserialize)]
pub struct ResetSandiRequest {
    pub kata_sandi: String,
}

#[derive(Debug, Deserialize)]
pub struct CatatPopulasiRequest {
    pub tanggal: NaiveDate,
    pub jumlah_ayam: i32,
    #[serde(default)]
    pub catatan: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CatatProduksiRequest {
    pub tanggal: NaiveDate,
    pub jumlah_butir: i32,
    pub berat_total_kg: f64,
    #[serde(default)]
    pub berat_rusak_kg: Option<f64>,
    pub populasi_ayam: i32,
    #[serde(default)]
    pub catatan: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct SaldoAwalRequest {
    pub tanggal: NaiveDate,
    pub jumlah_kg: f64,
    #[serde(default)]
    pub catatan: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RekonsiliasiRequest {
    pub tanggal: NaiveDate,
    pub stok_fisik_kg: f64,
    pub alasan: String,
}

#[derive(Debug, Deserialize)]
pub struct TolakKoreksiRequest {
    pub alasan_penolakan: String,
}

#[derive(Debug, Deserialize)]
pub struct BuatPesananRequest {
    pub tanggal_pesanan: NaiveDate,
    #[serde(default)]
    pub tanggal_perkiraan: Option<NaiveDate>,
    #[serde(default)]
    pub pelanggan_kode: Option<String>,
    pub berat_pesanan_kg: f64,
    pub harga_per_kg: f64,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub catatan: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UbahPesananRequest {
    #[serde(default)]
    pub tanggal_perkiraan: Option<NaiveDate>,
    #[serde(default)]
    pub pelanggan_kode: Option<String>,
    #[serde(default)]
    pub berat_pesanan_kg: Option<f64>,
    #[serde(default)]
    pub harga_per_kg: Option<f64>,
    #[serde(default)]
    pub catatan: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct RealisasiRequest {
    pub tanggal: NaiveDate,
    pub berat_diserahkan_kg: f64,
    pub harga_per_kg: f64,
    #[serde(default)]
    pub catatan: Option<String>,
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

#[derive(Debug, Default, Deserialize)]
pub struct HalamanQuery {
    pub halaman: Option<i64>,
    pub per_halaman: Option<i64>,
}

impl HalamanQuery {
    pub fn ambil(&self) -> (i64, i64) {
        let halaman = self.halaman.unwrap_or(1).max(1);
        let per_halaman = self.per_halaman.unwrap_or(25).clamp(1, 100);
        (halaman, per_halaman)
    }
}

#[derive(Debug, Default, Deserialize)]
pub struct RentangQuery {
    pub dari: Option<NaiveDate>,
    pub sampai: Option<NaiveDate>,
}

#[derive(Debug, Default, Deserialize)]
pub struct ProduksiQuery {
    pub halaman: Option<i64>,
    pub per_halaman: Option<i64>,
    pub dari: Option<NaiveDate>,
    pub sampai: Option<NaiveDate>,
}

#[derive(Debug, Default, Deserialize)]
pub struct PesananQuery {
    pub halaman: Option<i64>,
    pub per_halaman: Option<i64>,
    pub status: Option<String>,
    pub dari: Option<NaiveDate>,
    pub sampai: Option<NaiveDate>,
}

#[derive(Debug, Default, Deserialize)]
pub struct PenjualanQuery {
    pub halaman: Option<i64>,
    pub per_halaman: Option<i64>,
    pub dari: Option<NaiveDate>,
    pub sampai: Option<NaiveDate>,
}

#[derive(Debug, Default, Deserialize)]
pub struct AuditQuery {
    pub halaman: Option<i64>,
    pub per_halaman: Option<i64>,
    pub entitas: Option<String>,
    pub entitas_id: Option<i64>,
}

#[derive(Debug, Default, Deserialize)]
pub struct GrafikQuery {
    pub rentang: Option<i64>,
}

#[derive(Debug, Default, Deserialize)]
pub struct EksporQuery {
    pub jenis: Option<String>,
    pub dari: Option<NaiveDate>,
    pub sampai: Option<NaiveDate>,
}

// ---------------------------------------------------------------------------
// Response
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
pub struct PenggunaRingkas {
    pub id: i64,
    pub nama: String,
}

#[derive(Debug, Serialize)]
pub struct Pengguna {
    pub id: i64,
    pub username: String,
    pub nama_pengguna: String,
    pub peran: String,
    pub aktif: bool,
    pub dibuat_pada: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct ProfilPengguna {
    pub id: i64,
    pub username: String,
    pub nama_pengguna: String,
    pub peran: String,
}

#[derive(Debug, Serialize)]
pub struct LoginResponse {
    pub token: String,
    pub token_type: &'static str,
    pub expires_in: i64,
    pub user: ProfilPengguna,
}

#[derive(Debug, Serialize)]
pub struct Populasi {
    pub id: i64,
    pub tanggal: NaiveDate,
    pub jumlah_ayam: i32,
    pub catatan: Option<String>,
    pub dicatat_oleh: PenggunaRingkas,
    pub dibuat_pada: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct Produksi {
    pub id: i64,
    pub tanggal: NaiveDate,
    pub jumlah_butir: i32,
    pub berat_total_kg: f64,
    pub berat_rusak_kg: f64,
    pub berat_layak_jual_kg: f64,
    pub populasi_ayam: i32,
    pub produktivitas_pct: f64,
    pub catatan: Option<String>,
    pub dicatat_oleh: PenggunaRingkas,
    pub dibuat_pada: DateTime<Utc>,
    pub diperbarui_pada: DateTime<Utc>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stok_setelah: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct EntriLedger {
    pub id: i64,
    pub tanggal: NaiveDate,
    pub jenis: String,
    pub ref_tipe: Option<String>,
    pub ref_id: Option<i64>,
    pub delta_kg: f64,
    pub saldo_setelah: f64,
    pub keterangan: Option<String>,
    pub dicatat_oleh: PenggunaRingkas,
    pub dibuat_pada: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct Koreksi {
    pub id: i64,
    pub tanggal: NaiveDate,
    pub stok_fisik_kg: f64,
    pub saldo_sistem_kg: f64,
    pub selisih_kg: f64,
    pub alasan: String,
    pub status: String,
    pub alasan_penolakan: Option<String>,
    pub usulan_oleh: PenggunaRingkas,
    pub disetujui_oleh: Option<PenggunaRingkas>,
    pub dibuat_pada: DateTime<Utc>,
    pub diproses_pada: Option<DateTime<Utc>>,
}

#[derive(Debug, Serialize)]
pub struct RingkasanStok {
    pub saldo_kg: f64,
    pub tanggal_terakhir: Option<NaiveDate>,
}

#[derive(Debug, Serialize)]
pub struct Penjualan {
    pub id: i64,
    pub tanggal: NaiveDate,
    pub pesanan_id: Option<i64>,
    pub berat_diserahkan_kg: f64,
    pub harga_per_kg: f64,
    pub total: f64,
    pub catatan: Option<String>,
    pub dibuat_oleh: PenggunaRingkas,
    pub dibuat_pada: DateTime<Utc>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stok_setelah: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct Pesanan {
    pub id: i64,
    pub kode: String,
    pub tanggal_pesanan: NaiveDate,
    pub tanggal_perkiraan: Option<NaiveDate>,
    pub pelanggan_kode: Option<String>,
    pub berat_pesanan_kg: f64,
    pub harga_per_kg: f64,
    pub total: f64,
    pub status: String,
    pub catatan: Option<String>,
    pub dibuat_oleh: PenggunaRingkas,
    pub dibuat_pada: DateTime<Utc>,
    pub realisasi: Vec<Penjualan>,
}

#[derive(Debug, Serialize)]
pub struct RingkasanProduksi30Hari {
    pub butir: i64,
    pub kg: f64,
    pub hari_tercatat: i64,
}

#[derive(Debug, Serialize)]
pub struct RingkasanDashboard {
    pub populasi_ayam: i32,
    pub populasi_tanggal: Option<NaiveDate>,
    pub produksi_30_hari: RingkasanProduksi30Hari,
    pub produktivitas_pct: f64,
    pub stok_kg: f64,
    pub omzet_30_hari: f64,
    pub omzet_bulan_ini: f64,
    pub pesanan_menunggu: i64,
    pub koreksi_menunggu: i64,
}

#[derive(Debug, Serialize)]
pub struct TitikProduksiGrafik {
    pub tanggal: NaiveDate,
    pub butir: i64,
    pub kg: f64,
    pub produktivitas_pct: f64,
}

#[derive(Debug, Serialize)]
pub struct RekapBulananProduksi {
    pub bulan: String,
    pub butir: i64,
    pub kg: f64,
    pub rusak_kg: f64,
    pub rata_produktivitas_pct: f64,
    pub hari_tercatat: i64,
}

#[derive(Debug, Serialize)]
pub struct LaporanProduksi {
    pub total_butir: i64,
    pub total_kg: f64,
    pub total_rusak_kg: f64,
    pub rata_rata_produktivitas_pct: f64,
    pub hari_tercatat: i64,
    pub total_hari: i64,
    pub per_bulan: Vec<RekapBulananProduksi>,
}

#[derive(Debug, Serialize)]
pub struct RekapBulananPersediaan {
    pub bulan: String,
    pub masuk_kg: f64,
    pub keluar_kg: f64,
    pub koreksi_kg: f64,
    pub saldo_akhir_kg: f64,
}

#[derive(Debug, Serialize)]
pub struct RingkasanPersediaan {
    pub saldo_awal_kg: f64,
    pub total_masuk_kg: f64,
    pub total_keluar_kg: f64,
    pub total_koreksi_kg: f64,
    pub saldo_akhir_kg: f64,
    pub per_bulan: Vec<RekapBulananPersediaan>,
}

#[derive(Debug, Serialize)]
pub struct RekapBulananPenjualan {
    pub bulan: String,
    pub omzet: f64,
    pub kg: f64,
    pub transaksi: i64,
}

#[derive(Debug, Serialize)]
pub struct LaporanPenjualan {
    pub total_omzet: f64,
    pub total_kg: f64,
    pub jumlah_transaksi: i64,
    pub per_bulan: Vec<RekapBulananPenjualan>,
}

#[derive(Debug, Serialize)]
pub struct OmzetHarian {
    pub tanggal: NaiveDate,
    pub omzet: f64,
    pub kg: f64,
}

#[derive(Debug, Serialize)]
pub struct LaporanOmzet {
    pub total_omzet: f64,
    pub total_kg: f64,
    pub jumlah_transaksi: i64,
    pub harian: Vec<OmzetHarian>,
}

#[derive(Debug, Serialize)]
pub struct LaporanKelengkapan {
    pub total_hari: i64,
    pub hari_tercatat: i64,
    pub persentase: f64,
    pub hari_kosong: Vec<NaiveDate>,
}

#[derive(Debug, Serialize)]
pub struct AuditLog {
    pub id: i64,
    pub pengguna: Option<PenggunaRingkas>,
    pub aksi: String,
    pub entitas: String,
    pub entitas_id: Option<i64>,
    pub data_lama: Option<serde_json::Value>,
    pub data_baru: Option<serde_json::Value>,
    pub alamat_ip: Option<String>,
    pub dibuat_pada: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct AlasanKoreksi {
    pub kode: String,
    pub label: String,
}

#[derive(Debug, Serialize)]
pub struct HealthStatus {
    pub status: &'static str,
    pub versi: &'static str,
    pub database: &'static str,
}

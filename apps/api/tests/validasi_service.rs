//! Uji validasi lapisan service.
//!
//! Setiap use case memvalidasi masukan **sebelum** membuka transaksi. Uji ini
//! memakai pool yang sengaja tidak terjangkau, sehingga apa pun selain
//! `VALIDASI_GAGAL` berarti validasi tidak dijalankan lebih dulu.

use chrono::NaiveDate;
use sqlx::postgres::PgPoolOptions;
use std::time::Duration;

use sitelur_api::dto::{BuatPesananRequest, CatatProduksiRequest, RekonsiliasiRequest};
use sitelur_api::service::{penjualan, persediaan, produksi};

fn pool_mati() -> sqlx::PgPool {
    PgPoolOptions::new()
        .max_connections(1)
        .acquire_timeout(Duration::from_millis(150))
        .connect_lazy("postgres://postgres:postgres@127.0.0.1:1/sitelur")
        .expect("koneksi malas harus berhasil dibuat")
}

fn hari() -> NaiveDate {
    NaiveDate::from_ymd_opt(2026, 1, 15).expect("tanggal valid")
}

#[tokio::test]
async fn produksi_menolak_jumlah_butir_negatif() {
    let req = CatatProduksiRequest {
        tanggal: hari(),
        jumlah_butir: -5,
        berat_total_kg: 10.0,
        berat_rusak_kg: None,
        populasi_ayam: 100,
        catatan: None,
    };
    let err = produksi::catat(&pool_mati(), &req, 1, None)
        .await
        .expect_err("jumlah butir negatif harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
    assert!(err.detail.is_some_and(|d| d.contains_key("jumlah_butir")));
}

#[tokio::test]
async fn produksi_menolak_populasi_nol() {
    let req = CatatProduksiRequest {
        tanggal: hari(),
        jumlah_butir: 10,
        berat_total_kg: 10.0,
        berat_rusak_kg: None,
        populasi_ayam: 0,
        catatan: None,
    };
    let err = produksi::catat(&pool_mati(), &req, 1, None)
        .await
        .expect_err("populasi nol harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
    assert!(err.detail.is_some_and(|d| d.contains_key("populasi_ayam")));
}

#[tokio::test]
async fn produksi_menolak_berat_rusak_lebih_besar_dari_total() {
    let req = CatatProduksiRequest {
        tanggal: hari(),
        jumlah_butir: 10,
        berat_total_kg: 5.0,
        berat_rusak_kg: Some(9.0),
        populasi_ayam: 100,
        catatan: None,
    };
    let err = produksi::catat(&pool_mati(), &req, 1, None)
        .await
        .expect_err("berat rusak melebihi total harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
}

#[tokio::test]
async fn koreksi_menolak_stok_fisik_negatif() {
    let req = RekonsiliasiRequest {
        tanggal: hari(),
        stok_fisik_kg: -1.0,
        alasan: "Hitungan fisik gudang".to_string(),
    };
    let err = persediaan::rekonsiliasi(&pool_mati(), &req, 1, None)
        .await
        .expect_err("stok fisik negatif harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
    assert!(err.detail.is_some_and(|d| d.contains_key("stok_fisik_kg")));
}

#[tokio::test]
async fn koreksi_menolak_alasan_terlalu_pendek() {
    let req = RekonsiliasiRequest {
        tanggal: hari(),
        stok_fisik_kg: 10.0,
        alasan: "ab".to_string(),
    };
    let err = persediaan::rekonsiliasi(&pool_mati(), &req, 1, None)
        .await
        .expect_err("alasan terlalu pendek harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
    assert!(err.detail.is_some_and(|d| d.contains_key("alasan")));
}

#[tokio::test]
async fn pesanan_menolak_berat_nol() {
    let req = BuatPesananRequest {
        tanggal_pesanan: hari(),
        tanggal_perkiraan: None,
        pelanggan_kode: None,
        berat_pesanan_kg: 0.0,
        harga_per_kg: 30_000.0,
        status: None,
        catatan: None,
    };
    let err = penjualan::buat_pesanan(&pool_mati(), &req, 1, None)
        .await
        .expect_err("berat pesanan nol harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
    assert!(err
        .detail
        .is_some_and(|d| d.contains_key("berat_pesanan_kg")));
}

#[tokio::test]
async fn pesanan_menolak_status_tidak_dikenal() {
    let req = BuatPesananRequest {
        tanggal_pesanan: hari(),
        tanggal_perkiraan: None,
        pelanggan_kode: None,
        berat_pesanan_kg: 10.0,
        harga_per_kg: 30_000.0,
        status: Some("selesai".to_string()),
        catatan: None,
    };
    let err = penjualan::buat_pesanan(&pool_mati(), &req, 1, None)
        .await
        .expect_err("status pesanan tidak dikenal harus ditolak");
    assert_eq!(err.kode, "VALIDASI_GAGAL");
    assert!(err.detail.is_some_and(|d| d.contains_key("status")));
}

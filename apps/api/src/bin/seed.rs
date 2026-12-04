//! Seed data demo: 3 akun pengelola + 6 bulan riwayat operasional.
//!
//! Skrip ini idempoten — menjalankan dua kali tidak menggandakan data.

use chrono::{Duration, NaiveDate};
use rust_decimal::prelude::*;
use rust_decimal::Decimal;
use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;
use tracing_subscriber::EnvFilter;

use sitelur_api::auth;
use sitelur_api::config::Config;
use sitelur_api::repo;

const HARI: i64 = 180;

struct Rng(u64);

impl Rng {
    fn baru() -> Self {
        Rng(0x5EED_1234_ABCD_9876)
    }

    fn berikutnya(&mut self) -> u64 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        self.0
    }

    fn desimal(&mut self, min: f64, maks: f64) -> f64 {
        let t = ((self.berikutnya() >> 11) as f64) / ((1u64 << 53) as f64);
        min + t * (maks - min)
    }

    fn bulat(&mut self, min: i64, maks: i64) -> i64 {
        min + (self.berikutnya() % ((maks - min + 1) as u64)) as i64
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    let config = Config::dari_env()?;
    let pool = PgPoolOptions::new()
        .max_connections(4)
        .connect(&config.database_url)
        .await?;

    let admin = pasti_pengguna(
        &pool,
        &config,
        "admin",
        "Administrator BUMDes",
        "admin",
        "admin123",
    )
    .await?;
    let petugas = pasti_pengguna(
        &pool,
        &config,
        "petugas",
        "Petugas ABK Telgawah",
        "petugas",
        "petugas123",
    )
    .await?;
    let pengurus = pasti_pengguna(
        &pool,
        &config,
        "pengurus",
        "Pengurus BUMDes Guyub Rukun",
        "pengurus",
        "pengurus123",
    )
    .await?;

    let sudah: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM produksi")
        .fetch_one(&pool)
        .await?;
    if sudah > 0 {
        tracing::info!("Data demo sudah ada ({sudah} entri produksi). Seed dilewati.");
        return Ok(());
    }

    // Mode `--pengguna-saja` menyiapkan akun awal tanpa data operasional,
    // dipakai skenario uji penerimaan yang membutuhkan basis data kosong.
    if std::env::args().any(|a| a == "--pengguna-saja") {
        tracing::info!("Mode pengguna-saja: akun awal dibuat, data demo dilewati.");
        return Ok(());
    }

    seed_demo(&pool, admin, petugas, pengurus).await?;
    tracing::info!("Seed data demo selesai.");
    Ok(())
}

/// Pastikan pengguna ada; buat bila belum, lalu kembalikan id-nya.
async fn pasti_pengguna(
    pool: &PgPool,
    config: &Config,
    username: &str,
    nama: &str,
    peran: &str,
    kata_sandi: &str,
) -> anyhow::Result<i64> {
    if let Some(user) = repo::user_by_username(pool, username).await? {
        return Ok(user.id);
    }

    let hash = auth::hash_kata_sandi(kata_sandi, config)?;
    let mut tx = pool.begin().await?;
    let id = repo::insert_user(&mut tx, username, nama, &hash, peran).await?;
    repo::insert_audit(
        &mut tx,
        Some(id),
        "create",
        "pengguna",
        Some(id),
        None,
        Some(serde_json::json!({ "username": username, "peran": peran })),
        None,
    )
    .await?;
    tx.commit().await?;
    Ok(id)
}

struct PesananDemo {
    tanggal: NaiveDate,
    tanggal_realisasi: NaiveDate,
    pelanggan: String,
    berat: Decimal,
    harga: Decimal,
}

async fn seed_demo(pool: &PgPool, admin: i64, petugas: i64, pengurus: i64) -> anyhow::Result<()> {
    let mut rng = Rng::baru();
    let hari_ini = chrono::Utc::now().date_naive();
    let mulai = hari_ini - Duration::days(HARI - 1);

    // Susun daftar pesanan lebih dulu supaya realisasinya bisa dipasangkan per hari.
    let mut pesanan_demo: Vec<PesananDemo> = Vec::new();
    for i in 0..HARI {
        if i % 3 != 1 {
            continue;
        }
        let tanggal = mulai + Duration::days(i);
        let berat = Decimal::from_f64_retain((rng.desimal(8.0, 38.0) * 100.0).round() / 100.0)
            .unwrap_or(Decimal::new(1500, 2));
        let harga = Decimal::from(rng.bulat(54, 58) * 500);
        pesanan_demo.push(PesananDemo {
            tanggal,
            tanggal_realisasi: tanggal + Duration::days(rng.bulat(0, 2)),
            pelanggan: format!("P-{:03}", rng.bulat(1, 12)),
            berat,
            harga,
        });
    }

    let mut tx = pool.begin().await?;
    repo::kunci_stok(&mut *tx).await?;

    // Populasi ayam: tiga batch penempatan.
    let batch = [
        (0i64, 2000i32, "Penempatan ayam batch pertama"),
        (60, 2500, "Penempatan ayam batch kedua"),
        (120, 2200, "Penempatan ayam batch ketiga"),
    ];
    let mut populasi_aktif = 2000i32;
    for (hari_ke, jumlah, catatan) in batch {
        let tanggal = mulai + Duration::days(hari_ke);
        repo::insert_populasi(&mut tx, tanggal, jumlah, Some(catatan), admin).await?;
        populasi_aktif = jumlah;
    }

    // Saldo awal periode.
    let tanggal_awal = mulai;
    repo::insert_ledger(
        &mut tx,
        tanggal_awal,
        "saldo_awal",
        Some("saldo_awal"),
        None,
        Decimal::new(5000, 2),
        Some("Saldo awal periode"),
        admin,
    )
    .await?;

    let mut indeks_pesanan = 0usize;

    for i in 0..HARI {
        let tanggal = mulai + Duration::days(i);

        for (hari_ke, jumlah, _) in batch {
            if hari_ke == i {
                populasi_aktif = jumlah;
            }
        }

        // Produksi harian (sekitar 6% hari tanpa pencatatan).
        if rng.bulat(0, 99) >= 6 {
            let butir = (populasi_aktif as f64 * rng.desimal(0.50, 0.64)).round() as i32;
            let berat_total = Decimal::from_f64_retain(
                (butir as f64 * rng.desimal(0.0585, 0.0645) * 100.0).round() / 100.0,
            )
            .unwrap_or(Decimal::ZERO);
            let rusak = Decimal::from_f64_retain(
                (berat_total.to_f64().unwrap_or(0.0) * rng.desimal(0.004, 0.028) * 100.0).round()
                    / 100.0,
            )
            .unwrap_or(Decimal::ZERO);
            let catatan = if rng.bulat(0, 99) > 70 {
                Some("Pengumpulan telur pagi dan sore digabung.".to_string())
            } else {
                None
            };

            let id = repo::insert_produksi(
                &mut tx,
                tanggal,
                butir,
                berat_total,
                rusak,
                populasi_aktif,
                catatan.as_deref(),
                if i % 3 == 0 { petugas } else { pengurus },
            )
            .await?;

            let layak = repo::n(berat_total) - repo::n(rusak);
            repo::insert_ledger(
                &mut tx,
                tanggal,
                "masuk",
                Some("produksi"),
                Some(id),
                Decimal::from_f64_retain(layak).unwrap_or(Decimal::ZERO),
                catatan.as_deref(),
                if i % 3 == 0 { petugas } else { pengurus },
            )
            .await?;

            repo::insert_audit(
                &mut tx,
                Some(if i % 3 == 0 { petugas } else { pengurus }),
                "create",
                "produksi",
                Some(id),
                None,
                Some(serde_json::json!({ "tanggal": tanggal.to_string(), "jumlah_butir": butir })),
                None,
            )
            .await?;
        }

        // Realisasi pesanan yang jatuh tempo hari ini.
        while indeks_pesanan < pesanan_demo.len()
            && pesanan_demo[indeks_pesanan].tanggal_realisasi <= tanggal
        {
            let pesanan = &pesanan_demo[indeks_pesanan];
            let kode = format!(
                "PSN-{}-{:03}",
                pesanan.tanggal.format("%Y%m%d"),
                indeks_pesanan + 1
            );
            let pesanan_id = repo::insert_pesanan(
                &mut tx,
                &kode,
                pesanan.tanggal,
                Some(pesanan.tanggal_realisasi),
                Some(&pesanan.pelanggan),
                pesanan.berat,
                pesanan.harga,
                "menunggu",
                None,
                petugas,
            )
            .await?;

            let penjualan_id = repo::insert_penjualan(
                &mut tx,
                pesanan.tanggal_realisasi,
                Some(pesanan_id),
                pesanan.berat,
                pesanan.harga,
                None,
                petugas,
            )
            .await?;

            repo::insert_ledger(
                &mut tx,
                pesanan.tanggal_realisasi,
                "keluar",
                Some("penjualan"),
                Some(penjualan_id),
                -pesanan.berat,
                Some(&format!("Realisasi pesanan {kode}")),
                petugas,
            )
            .await?;

            repo::set_status_pesanan(&mut tx, pesanan_id, "diserahkan").await?;

            repo::insert_audit(
                &mut tx,
                Some(petugas),
                "create",
                "penjualan",
                Some(penjualan_id),
                None,
                Some(serde_json::json!({
                    "tanggal": pesanan.tanggal_realisasi.to_string(),
                    "pesanan_id": pesanan_id,
                    "berat_diserahkan_kg": repo::n(pesanan.berat)
                })),
                None,
            )
            .await?;

            indeks_pesanan += 1;
        }
    }

    tx.commit().await?;
    Ok(())
}

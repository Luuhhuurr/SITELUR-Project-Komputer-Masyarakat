//! Kueri ringkasan, dashboard, dan laporan (agregasi di sisi database).

use chrono::{Datelike, NaiveDate, Utc};
use sqlx::Row;

use crate::dto::*;
use crate::error::AppResult;
use crate::repo::n;

/// Saldo stok beserta tanggal transaksi terakhir.
pub async fn ringkasan_stok(pool: &sqlx::PgPool) -> AppResult<RingkasanStok> {
    let row =
        sqlx::query("SELECT saldo_setelah, tanggal FROM stok_ledger ORDER BY id DESC LIMIT 1")
            .fetch_optional(pool)
            .await?;
    Ok(match row {
        Some(r) => RingkasanStok {
            saldo_kg: n(r.get("saldo_setelah")),
            tanggal_terakhir: Some(r.get("tanggal")),
        },
        None => RingkasanStok {
            saldo_kg: 0.0,
            tanggal_terakhir: None,
        },
    })
}

pub async fn ringkasan_dashboard(pool: &sqlx::PgPool) -> AppResult<RingkasanDashboard> {
    let hari_ini = Utc::now().date_naive();
    let sejak_30 = hari_ini - chrono::Duration::days(29);
    let awal_bulan = hari_ini.with_day(1).unwrap_or(hari_ini);

    let populasi = sqlx::query(
        "SELECT tanggal, jumlah_ayam FROM populasi ORDER BY tanggal DESC, id DESC LIMIT 1",
    )
    .fetch_optional(pool)
    .await?;

    let produksi = sqlx::query(
        "SELECT COALESCE(SUM(jumlah_butir), 0) AS butir,
                COALESCE(SUM(berat_layak_jual_kg), 0) AS kg,
                COUNT(DISTINCT tanggal) AS hari,
                COALESCE(ROUND(AVG(produktivitas_pct), 2), 0) AS produktivitas
         FROM produksi WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(sejak_30)
    .bind(hari_ini)
    .fetch_one(pool)
    .await?;

    let stok = ringkasan_stok(pool).await?;

    let omzet = sqlx::query(
        "SELECT COALESCE(SUM(total), 0) AS omzet FROM penjualan WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(sejak_30)
    .bind(hari_ini)
    .fetch_one(pool)
    .await?;

    let omzet_bulan = sqlx::query(
        "SELECT COALESCE(SUM(total), 0) AS omzet FROM penjualan WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(awal_bulan)
    .bind(hari_ini)
    .fetch_one(pool)
    .await?;

    let pesanan_menunggu: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM pesanan WHERE status = 'menunggu'")
            .fetch_one(pool)
            .await?;

    let koreksi_menunggu: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM koreksi WHERE status = 'usulan'")
            .fetch_one(pool)
            .await?;

    Ok(RingkasanDashboard {
        populasi_ayam: populasi
            .as_ref()
            .map(|r| r.get::<i32, _>("jumlah_ayam"))
            .unwrap_or(0),
        populasi_tanggal: populasi.as_ref().map(|r| r.get("tanggal")),
        produksi_30_hari: RingkasanProduksi30Hari {
            butir: produksi.get("butir"),
            kg: n(produksi.get("kg")),
            hari_tercatat: produksi.get("hari"),
        },
        produktivitas_pct: n(produksi.get("produktivitas")),
        stok_kg: stok.saldo_kg,
        omzet_30_hari: n(omzet.get("omzet")),
        omzet_bulan_ini: n(omzet_bulan.get("omzet")),
        pesanan_menunggu,
        koreksi_menunggu,
    })
}

pub async fn grafik_produksi(
    pool: &sqlx::PgPool,
    sejak: NaiveDate,
) -> AppResult<Vec<TitikProduksiGrafik>> {
    let rows = sqlx::query(
        "SELECT tanggal, SUM(jumlah_butir) AS butir, SUM(berat_layak_jual_kg) AS kg,
                ROUND(AVG(produktivitas_pct), 2) AS produktivitas
         FROM produksi WHERE tanggal >= $1 GROUP BY tanggal ORDER BY tanggal ASC",
    )
    .bind(sejak)
    .fetch_all(pool)
    .await?;
    Ok(rows
        .iter()
        .map(|r| TitikProduksiGrafik {
            tanggal: r.get("tanggal"),
            butir: r.get("butir"),
            kg: n(r.get("kg")),
            produktivitas_pct: n(r.get("produktivitas")),
        })
        .collect())
}

pub async fn laporan_produksi(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<LaporanProduksi> {
    let total = sqlx::query(
        "SELECT COALESCE(SUM(jumlah_butir), 0) AS butir,
                COALESCE(SUM(berat_layak_jual_kg), 0) AS kg,
                COALESCE(SUM(berat_rusak_kg), 0) AS rusak,
                COALESCE(ROUND(AVG(produktivitas_pct), 2), 0) AS produktivitas,
                COUNT(DISTINCT tanggal) AS hari
         FROM produksi WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_one(pool)
    .await?;

    let bulanan = sqlx::query(
        "SELECT to_char(tanggal, 'YYYY-MM') AS bulan,
                SUM(jumlah_butir) AS butir, SUM(berat_layak_jual_kg) AS kg,
                SUM(berat_rusak_kg) AS rusak, ROUND(AVG(produktivitas_pct), 2) AS produktivitas,
                COUNT(DISTINCT tanggal) AS hari
         FROM produksi WHERE tanggal BETWEEN $1 AND $2
         GROUP BY 1 ORDER BY 1",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_all(pool)
    .await?;

    let total_hari = (sampai - dari).num_days() + 1;
    Ok(LaporanProduksi {
        total_butir: total.get("butir"),
        total_kg: n(total.get("kg")),
        total_rusak_kg: n(total.get("rusak")),
        rata_rata_produktivitas_pct: n(total.get("produktivitas")),
        hari_tercatat: total.get("hari"),
        total_hari,
        per_bulan: bulanan
            .iter()
            .map(|r| RekapBulananProduksi {
                bulan: r.get("bulan"),
                butir: r.get("butir"),
                kg: n(r.get("kg")),
                rusak_kg: n(r.get("rusak")),
                rata_produktivitas_pct: n(r.get("produktivitas")),
                hari_tercatat: r.get("hari"),
            })
            .collect(),
    })
}

pub async fn ringkasan_persediaan(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<RingkasanPersediaan> {
    let total = sqlx::query(
        "SELECT COALESCE(SUM(CASE WHEN jenis = 'saldo_awal' THEN delta_kg ELSE 0 END), 0) AS awal,
                COALESCE(SUM(CASE WHEN jenis = 'masuk' THEN delta_kg ELSE 0 END), 0) AS masuk,
                COALESCE(SUM(CASE WHEN jenis = 'keluar' THEN -delta_kg ELSE 0 END), 0) AS keluar,
                COALESCE(SUM(CASE WHEN jenis = 'koreksi' THEN delta_kg ELSE 0 END), 0) AS koreksi
         FROM stok_ledger WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_one(pool)
    .await?;

    let bulanan = sqlx::query(
        "SELECT t.bulan, t.masuk, t.keluar, t.koreksi,
                COALESCE((SELECT l.saldo_setelah FROM stok_ledger l
                          WHERE to_char(l.tanggal, 'YYYY-MM') = t.bulan
                          ORDER BY l.id DESC LIMIT 1), 0) AS saldo_akhir
         FROM (
            SELECT to_char(tanggal, 'YYYY-MM') AS bulan,
                   COALESCE(SUM(CASE WHEN jenis = 'masuk' THEN delta_kg ELSE 0 END), 0) AS masuk,
                   COALESCE(SUM(CASE WHEN jenis = 'keluar' THEN -delta_kg ELSE 0 END), 0) AS keluar,
                   COALESCE(SUM(CASE WHEN jenis = 'koreksi' THEN delta_kg ELSE 0 END), 0) AS koreksi
            FROM stok_ledger WHERE tanggal BETWEEN $1 AND $2
            GROUP BY 1
         ) t ORDER BY t.bulan",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_all(pool)
    .await?;

    let stok = ringkasan_stok(pool).await?;
    Ok(RingkasanPersediaan {
        saldo_awal_kg: n(total.get("awal")),
        total_masuk_kg: n(total.get("masuk")),
        total_keluar_kg: n(total.get("keluar")),
        total_koreksi_kg: n(total.get("koreksi")),
        saldo_akhir_kg: stok.saldo_kg,
        per_bulan: bulanan
            .iter()
            .map(|r| RekapBulananPersediaan {
                bulan: r.get("bulan"),
                masuk_kg: n(r.get("masuk")),
                keluar_kg: n(r.get("keluar")),
                koreksi_kg: n(r.get("koreksi")),
                saldo_akhir_kg: n(r.get("saldo_akhir")),
            })
            .collect(),
    })
}

pub async fn laporan_penjualan(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<LaporanPenjualan> {
    let total = sqlx::query(
        "SELECT COALESCE(SUM(total), 0) AS omzet,
                COALESCE(SUM(berat_diserahkan_kg), 0) AS kg,
                COUNT(*) AS transaksi
         FROM penjualan WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_one(pool)
    .await?;

    let bulanan = sqlx::query(
        "SELECT to_char(tanggal, 'YYYY-MM') AS bulan, SUM(total) AS omzet,
                SUM(berat_diserahkan_kg) AS kg, COUNT(*) AS transaksi
         FROM penjualan WHERE tanggal BETWEEN $1 AND $2
         GROUP BY 1 ORDER BY 1",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_all(pool)
    .await?;

    Ok(LaporanPenjualan {
        total_omzet: n(total.get("omzet")),
        total_kg: n(total.get("kg")),
        jumlah_transaksi: total.get("transaksi"),
        per_bulan: bulanan
            .iter()
            .map(|r| RekapBulananPenjualan {
                bulan: r.get("bulan"),
                omzet: n(r.get("omzet")),
                kg: n(r.get("kg")),
                transaksi: r.get("transaksi"),
            })
            .collect(),
    })
}

pub async fn laporan_omzet(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<LaporanOmzet> {
    let total = sqlx::query(
        "SELECT COALESCE(SUM(total), 0) AS omzet,
                COALESCE(SUM(berat_diserahkan_kg), 0) AS kg,
                COUNT(*) AS transaksi
         FROM penjualan WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_one(pool)
    .await?;

    let harian = sqlx::query(
        "SELECT tanggal, SUM(total) AS omzet, SUM(berat_diserahkan_kg) AS kg
         FROM penjualan WHERE tanggal BETWEEN $1 AND $2
         GROUP BY tanggal ORDER BY tanggal ASC",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_all(pool)
    .await?;

    Ok(LaporanOmzet {
        total_omzet: n(total.get("omzet")),
        total_kg: n(total.get("kg")),
        jumlah_transaksi: total.get("transaksi"),
        harian: harian
            .iter()
            .map(|r| OmzetHarian {
                tanggal: r.get("tanggal"),
                omzet: n(r.get("omzet")),
                kg: n(r.get("kg")),
            })
            .collect(),
    })
}

pub async fn laporan_kelengkapan(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<LaporanKelengkapan> {
    let hari_tercatat: i64 = sqlx::query_scalar(
        "SELECT COUNT(DISTINCT tanggal) FROM produksi WHERE tanggal BETWEEN $1 AND $2",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_one(pool)
    .await?;

    let tercatat: Vec<NaiveDate> =
        sqlx::query_scalar("SELECT DISTINCT tanggal FROM produksi WHERE tanggal BETWEEN $1 AND $2")
            .bind(dari)
            .bind(sampai)
            .fetch_all(pool)
            .await?;

    let total_hari = (sampai - dari).num_days() + 1;
    let mut hari_kosong: Vec<NaiveDate> = Vec::new();
    let mut cursor = dari;
    while cursor <= sampai {
        if !tercatat.contains(&cursor) {
            hari_kosong.push(cursor);
        }
        cursor += chrono::Duration::days(1);
    }

    let persentase = if total_hari > 0 {
        ((hari_tercatat as f64) / (total_hari as f64)) * 100.0
    } else {
        0.0
    };

    Ok(LaporanKelengkapan {
        total_hari,
        hari_tercatat,
        persentase: (persentase * 100.0).round() / 100.0,
        hari_kosong,
    })
}

/// Data mentah untuk ekspor CSV.
pub async fn data_ekspor(
    pool: &sqlx::PgPool,
    jenis: &str,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<Vec<Vec<String>>> {
    let kolom: Vec<String>;
    let mut baris: Vec<Vec<String>> = Vec::new();

    match jenis {
        "produksi" => {
            kolom = vec![
                "Tanggal".into(),
                "Jumlah Butir".into(),
                "Berat Total (kg)".into(),
                "Berat Rusak (kg)".into(),
                "Berat Layak Jual (kg)".into(),
                "Populasi Ayam".into(),
                "Produktivitas (%)".into(),
                "Catatan".into(),
            ];
            let rows = sqlx::query(
                "SELECT tanggal, jumlah_butir, berat_total_kg, berat_rusak_kg, berat_layak_jual_kg,
                        populasi_ayam, produktivitas_pct, catatan
                 FROM produksi WHERE tanggal BETWEEN $1 AND $2 ORDER BY tanggal ASC, id ASC",
            )
            .bind(dari)
            .bind(sampai)
            .fetch_all(pool)
            .await?;
            for r in rows.iter() {
                baris.push(vec![
                    r.get::<NaiveDate, _>("tanggal").to_string(),
                    r.get::<i32, _>("jumlah_butir").to_string(),
                    n(r.get("berat_total_kg")).to_string(),
                    n(r.get("berat_rusak_kg")).to_string(),
                    n(r.get("berat_layak_jual_kg")).to_string(),
                    r.get::<i32, _>("populasi_ayam").to_string(),
                    n(r.get("produktivitas_pct")).to_string(),
                    r.get::<Option<String>, _>("catatan").unwrap_or_default(),
                ]);
            }
        }
        "persediaan" => {
            kolom = vec![
                "Tanggal".into(),
                "Jenis".into(),
                "Referensi".into(),
                "Delta (kg)".into(),
                "Saldo Setelah (kg)".into(),
                "Keterangan".into(),
            ];
            let rows = sqlx::query(
                "SELECT tanggal, jenis::text AS jenis, ref_tipe::text AS ref_tipe, ref_id,
                        delta_kg, saldo_setelah, keterangan
                 FROM stok_ledger WHERE tanggal BETWEEN $1 AND $2 ORDER BY tanggal ASC, id ASC",
            )
            .bind(dari)
            .bind(sampai)
            .fetch_all(pool)
            .await?;
            for r in rows.iter() {
                let ref_tipe: Option<String> = r.get("ref_tipe");
                let ref_id: Option<i64> = r.get("ref_id");
                let referensi = match (ref_tipe, ref_id) {
                    (Some(t), Some(i)) => format!("{t}#{i}"),
                    (Some(t), None) => t,
                    _ => "-".to_string(),
                };
                baris.push(vec![
                    r.get::<NaiveDate, _>("tanggal").to_string(),
                    r.get::<String, _>("jenis"),
                    referensi,
                    n(r.get("delta_kg")).to_string(),
                    n(r.get("saldo_setelah")).to_string(),
                    r.get::<Option<String>, _>("keterangan").unwrap_or_default(),
                ]);
            }
        }
        "penjualan" => {
            kolom = vec![
                "Tanggal".into(),
                "Pesanan".into(),
                "Berat (kg)".into(),
                "Harga per Kg".into(),
                "Total".into(),
                "Catatan".into(),
            ];
            let rows = sqlx::query(
                "SELECT tanggal, pesanan_id, berat_diserahkan_kg, harga_per_kg, total, catatan
                 FROM penjualan WHERE tanggal BETWEEN $1 AND $2 ORDER BY tanggal ASC, id ASC",
            )
            .bind(dari)
            .bind(sampai)
            .fetch_all(pool)
            .await?;
            for r in rows.iter() {
                let pesanan_id: Option<i64> = r.get("pesanan_id");
                baris.push(vec![
                    r.get::<NaiveDate, _>("tanggal").to_string(),
                    pesanan_id
                        .map(|i| i.to_string())
                        .unwrap_or_else(|| "-".into()),
                    n(r.get("berat_diserahkan_kg")).to_string(),
                    n(r.get("harga_per_kg")).to_string(),
                    n(r.get("total")).to_string(),
                    r.get::<Option<String>, _>("catatan").unwrap_or_default(),
                ]);
            }
        }
        _ => {
            return Err(crate::error::AppError::validasi_field(
                "Jenis laporan tidak dikenal.",
                "jenis",
                "Jenis harus salah satu dari: produksi, persediaan, penjualan.",
            ))
        }
    }

    let mut hasil = Vec::with_capacity(baris.len() + 1);
    hasil.push(kolom);
    hasil.extend(baris);
    Ok(hasil)
}

//! Modul analitik — mengubah data operasional menjadi insight yang dapat ditindaklanjuti.
//!
//! Modul ini menjawab pertanyaan yang tidak bisa dijawab oleh laporan biasa:
//! produksi sedang naik atau turun, berapa lama stok bisa menutupi kebutuhan,
//! hari mana yang pencatatannya anomalous, dan seberapa sehat usaha secara
//! keseluruhan.

pub mod perhitungan;

use chrono::NaiveDate;
use sqlx::Row;

use crate::dto::*;
use crate::error::AppResult;
use crate::repo::n;

use perhitungan::{
    arah_tren, hari_pasok, skor_kecukupan_stok, skor_kelengkapan, skor_kesehatan, skor_konsistensi,
    skor_tren_produksi, status_stok,
};

/// Ambil deret produksi harian dalam satu rentang tanggal.
async fn deret_produksi(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<Vec<(NaiveDate, i64, f64)>> {
    let rows = sqlx::query(
        "SELECT tanggal, SUM(jumlah_butir) AS butir, SUM(berat_layak_jual_kg) AS kg
         FROM produksi WHERE tanggal BETWEEN $1 AND $2
         GROUP BY tanggal ORDER BY tanggal ASC",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_all(pool)
    .await?;

    Ok(rows
        .iter()
        .map(|r| (r.get("tanggal"), r.get("butir"), n(r.get("kg"))))
        .collect())
}

/// Ambil deret penjualan harian (berat kg dan omzet) dalam satu rentang tanggal.
async fn deret_penjualan(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<Vec<(NaiveDate, f64, f64)>> {
    let rows = sqlx::query(
        "SELECT tanggal, SUM(berat_diserahkan_kg) AS kg, SUM(total) AS omzet
         FROM penjualan WHERE tanggal BETWEEN $1 AND $2
         GROUP BY tanggal ORDER BY tanggal ASC",
    )
    .bind(dari)
    .bind(sampai)
    .fetch_all(pool)
    .await?;

    Ok(rows
        .iter()
        .map(|r| (r.get("tanggal"), n(r.get("kg")), n(r.get("omzet"))))
        .collect())
}

/// Hitung insight analitik untuk satu rentang tanggal.
///
/// Rentang `dari`–`sampai` dipakai sebagai periode pembanding utama, dan
/// periode dengan durasi yang sama tepat sebelumnya dipakai sebagai pembanding
/// untuk mengukur tren.
pub async fn insight(
    pool: &sqlx::PgPool,
    dari: NaiveDate,
    sampai: NaiveDate,
) -> AppResult<InsightAnalitik> {
    let durasi_hari = (sampai - dari).num_days() + 1;
    let periode_lama_sampai = dari - chrono::Duration::days(1);
    let periode_lama_dari = periode_lama_sampai - chrono::Duration::days(durasi_hari - 1);

    let produksi = deret_produksi(pool, dari, sampai).await?;
    let produksi_lama = deret_produksi(pool, periode_lama_dari, periode_lama_sampai).await?;
    let penjualan = deret_penjualan(pool, dari, sampai).await?;

    // --- Produksi harian & tren ---
    let total_butir: i64 = produksi.iter().map(|(_, b, _)| *b).sum();
    let total_kg: f64 = produksi.iter().map(|(_, _, k)| *k).sum();

    let butir_harian: Vec<f64> = produksi.iter().map(|(_, b, _)| *b as f64).collect();
    let rata_butir = perhitungan::rata_rata(&butir_harian).unwrap_or(0.0);
    let rata_butir_lama = perhitungan::rata_rata(
        &produksi_lama
            .iter()
            .map(|(_, b, _)| *b as f64)
            .collect::<Vec<_>>(),
    )
    .unwrap_or(0.0);

    let perubahan_butir = perhitungan::perubahan_pct(rata_butir, rata_butir_lama);
    let arah = arah_tren(perubahan_butir);

    // Rata-rata bergerak 7 hari untuk mem_smooth grafik produksi harian.
    let moving = perhitungan::rata_berjalan(&butir_harian, 7);
    let titik_tren: Vec<TitikTren> = produksi
        .iter()
        .enumerate()
        .map(|(i, (tanggal, butir, kg))| TitikTren {
            tanggal: *tanggal,
            butir: *butir,
            kg: *kg,
            rata_berjalan_7: moving.get(i).copied().flatten(),
        })
        .collect();

    // --- Stok & proyeksi ---
    let stok = crate::laporan::ringkasan_stok(pool).await?;
    let kg_masuk_harian = if durasi_hari > 0 {
        total_kg / durasi_hari as f64
    } else {
        0.0
    };
    let kg_keluar_harian = if durasi_hari > 0 {
        penjualan.iter().map(|(_, kg, _)| *kg).sum::<f64>() / durasi_hari as f64
    } else {
        0.0
    };
    let hari_pasok = hari_pasok(stok.saldo_kg, kg_masuk_harian, kg_keluar_harian);
    let status = status_stok(hari_pasok);

    // Tanggal perkiraan stok habis: hari ini ditambah hari pasok.
    let perkiraan_habis = hari_pasok.and_then(|h| {
        let hari = h.ceil() as i64;
        if hari < 0 {
            return None;
        }
        Some(chrono::Utc::now().date_naive() + chrono::Duration::days(hari))
    });

    // --- Anomali ---
    let mut anomali: Vec<Anomali> = Vec::new();
    for (tanggal, butir, kg) in &produksi {
        let nilai = *butir as f64;
        if let Some(z) = perhitungan::z_modifikasi(nilai, &butir_harian) {
            if z.abs() >= 3.5 {
                anomali.push(Anomali {
                    tanggal: *tanggal,
                    jenis: if z > 0.0 {
                        "produksi_di_atas_normal".to_string()
                    } else {
                        "produksi_di_bawah_normal".to_string()
                    },
                    nilai,
                    deviasi: z,
                    keterangan: Some(format!(
                        "Produksi {nilai:.0} butir menyimpang jauh dari median harian."
                    )),
                    kg: *kg,
                });
            }
        }
    }
    anomali.sort_by(|a, b| {
        a.deviasi
            .abs()
            .partial_cmp(&b.deviasi.abs())
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    anomali.truncate(10);

    // --- Kelengkapan data ---
    let kelengkapan = crate::laporan::laporan_kelengkapan(pool, dari, sampai).await?;
    let skor_kelengkapan = skor_kelengkapan(kelengkapan.hari_tercatat, kelengkapan.total_hari);

    // --- Konsistensi penjualan ---
    let penjualan_harian: Vec<f64> = penjualan.iter().map(|(_, kg, _)| *kg).collect();
    let skor_konsistensi = skor_konsistensi(&penjualan_harian);

    // --- Skor kesehatan ---
    let komponen = vec![
        KomponenSkor {
            nama: "Tren produksi".to_string(),
            skor: skor_tren_produksi(perubahan_butir),
            bobot: 0.35,
            catatan: Some(format!(
                "Rata-rata harian {} butir, berubah {:+.1}% dari periode sebelumnya.",
                rata_butir,
                perubahan_butir.unwrap_or(0.0)
            )),
        },
        KomponenSkor {
            nama: "Kecukupan stok".to_string(),
            skor: skor_kecukupan_stok(hari_pasok),
            bobot: 0.30,
            catatan: match hari_pasok {
                Some(h) => Some(format!("Stok diperkirakan cukup {:.0} hari lagi.", h)),
                None => Some(
                    "Produksi saat ini menutupi permintaan; stok tidak diperkirakan habis."
                        .to_string(),
                ),
            },
        },
        KomponenSkor {
            nama: "Kelengkapan pencatatan".to_string(),
            skor: skor_kelengkapan,
            bobot: 0.20,
            catatan: Some(format!(
                "{} dari {} hari tercatat ({:.1}%).",
                kelengkapan.hari_tercatat, kelengkapan.total_hari, kelengkapan.persentase
            )),
        },
        KomponenSkor {
            nama: "Konsistensi penjualan".to_string(),
            skor: skor_konsistensi,
            bobot: 0.15,
            catatan: Some(format!(
                "Rata-rata {:.1} kg terjual per hari.",
                if durasi_hari > 0 {
                    penjualan_harian.iter().sum::<f64>() / durasi_hari as f64
                } else {
                    0.0
                }
            )),
        },
    ];

    let skor = skor_kesehatan(
        &komponen
            .iter()
            .map(|k| (k.skor, k.bobot))
            .collect::<Vec<_>>(),
    );
    let mutu = perhitungan::mutu_kesehatan(skor);

    Ok(InsightAnalitik {
        periode: PeriodeAnalitik {
            dari,
            sampai,
            total_hari: kelengkapan.total_hari,
            hari_tercatat: kelengkapan.hari_tercatat,
        },
        produksi: AnalitikProduksi {
            total_butir,
            total_kg,
            rata_butir_harian: (rata_butir * 100.0).round() / 100.0,
            // Basis yang sama dengan `rata_butir`: hari yang tercatat, bukan
            // hari kalender. Kalau memakai hari kalender, rata-rata kg dan
            // rata-rata butir memakai pembagi yang berbeda.
            rata_kg_harian: (perhitungan::rata_rata(
                &produksi.iter().map(|(_, _, k)| *k).collect::<Vec<_>>(),
            )
            .unwrap_or(0.0)
                * 100.0)
                .round()
                / 100.0,
            perubahan_pct: perubahan_butir.map(|p| (p * 100.0).round() / 100.0),
            arah_tren: arah.label().to_string(),
            titik: titik_tren,
        },
        stok: AnalitikStok {
            saldo_kg: stok.saldo_kg,
            kg_masuk_harian: (kg_masuk_harian * 100.0).round() / 100.0,
            kg_keluar_harian: (kg_keluar_harian * 100.0).round() / 100.0,
            hari_pasok: hari_pasok.map(|h| (h * 10.0).round() / 10.0),
            perkiraan_habis_pada: perkiraan_habis,
            status: status.label().to_string(),
        },
        anomali,
        kelengkapan: AnalitikKelengkapan {
            persentase: kelengkapan.persentase,
            hari_tercatat: kelengkapan.hari_tercatat,
            total_hari: kelengkapan.total_hari,
            hari_kosong: kelengkapan.hari_kosong,
        },
        kesehatan: AnalitikKesehatan {
            skor: (skor * 10.0).round() / 10.0,
            mutu: mutu.label().to_string(),
            komponen,
        },
    })
}

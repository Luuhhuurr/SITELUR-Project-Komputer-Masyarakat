//! Use case produksi — BR-01..BR-07.
//!
//! Setiap penulisan produksi bersifat atomik: data produksi, baris buku besar
//! stok, dan jejak audit ditulis dalam satu transaksi basis data.

use rust_decimal::Decimal;
use sqlx::PgPool;

use crate::domain;
use crate::dto::{CatatProduksiRequest, Produksi};
use crate::error::{AppError, AppResult};
use crate::util::teks_bersih;

/// Catat produksi baru dan menambah stok sebesar berat layak jual.
pub async fn catat(
    pool: &PgPool,
    req: &CatatProduksiRequest,
    dicatat_oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Produksi> {
    domain::validasi_populasi(req.populasi_ayam)?;
    if req.jumlah_butir < 0 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "jumlah_butir",
            "Jumlah butir tidak boleh negatif.",
        ));
    }

    let berat_total = domain::desimal_dari_f64(
        req.berat_total_kg,
        "berat_total_kg",
        "Berat total harus berupa angka.",
    )?;
    let berat_rusak = match req.berat_rusak_kg {
        Some(v) => {
            domain::desimal_dari_f64(v, "berat_rusak_kg", "Berat rusak harus berupa angka.")?
        }
        None => Decimal::ZERO,
    };
    let layak = domain::berat_layak_jual(berat_total, berat_rusak)?;
    domain::produktivitas_pct(req.jumlah_butir, req.populasi_ayam)?;
    let catatan = teks_bersih(req.catatan.clone());

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    let id = crate::repo::insert_produksi(
        &mut tx,
        req.tanggal,
        req.jumlah_butir,
        berat_total,
        berat_rusak,
        req.populasi_ayam,
        catatan.as_deref(),
        dicatat_oleh,
    )
    .await?;

    let stok_setelah = crate::repo::insert_ledger(
        &mut tx,
        req.tanggal,
        "masuk",
        Some("produksi"),
        Some(id),
        layak,
        catatan.as_deref(),
        dicatat_oleh,
    )
    .await?;

    crate::repo::insert_audit(
        &mut tx,
        Some(dicatat_oleh),
        "create",
        "produksi",
        Some(id),
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_butir": req.jumlah_butir,
            "berat_total_kg": req.berat_total_kg,
            "berat_rusak_kg": req.berat_rusak_kg,
            "populasi_ayam": req.populasi_ayam,
            "catatan": catatan
        })),
        alamat_ip,
    )
    .await?;

    tx.commit().await?;

    let mut produksi = crate::repo::produksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data produksi gagal dimuat setelah disimpan."))?;
    produksi.stok_setelah = Some(crate::repo::n(stok_setelah));
    Ok(produksi)
}

/// Koreksi data produksi oleh pengurus; buku besar stok menyesuaikan selisihnya.
pub async fn koreksi(
    pool: &PgPool,
    id: i64,
    req: &CatatProduksiRequest,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Produksi> {
    let lama = crate::repo::produksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Data produksi tidak ditemukan."))?;

    domain::validasi_populasi(req.populasi_ayam)?;
    let berat_total = domain::desimal_dari_f64(
        req.berat_total_kg,
        "berat_total_kg",
        "Berat total harus berupa angka.",
    )?;
    let berat_rusak = match req.berat_rusak_kg {
        Some(v) => {
            domain::desimal_dari_f64(v, "berat_rusak_kg", "Berat rusak harus berupa angka.")?
        }
        None => Decimal::ZERO,
    };
    let layak = domain::berat_layak_jual(berat_total, berat_rusak)?;
    let catatan = teks_bersih(req.catatan.clone());

    let selisih = layak - Decimal::try_from(lama.berat_layak_jual_kg).unwrap_or(Decimal::ZERO);

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    crate::repo::update_produksi(
        &mut tx,
        id,
        req.tanggal,
        req.jumlah_butir,
        berat_total,
        berat_rusak,
        req.populasi_ayam,
        catatan.as_deref(),
    )
    .await?;

    if !selisih.is_zero() {
        let jenis = if selisih > Decimal::ZERO {
            "masuk"
        } else {
            "keluar"
        };
        crate::repo::insert_ledger(
            &mut tx,
            req.tanggal,
            jenis,
            Some("produksi"),
            Some(id),
            selisih,
            Some("Penyesuaian koreksi data produksi"),
            oleh,
        )
        .await?;
    }

    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "update",
        "produksi",
        Some(id),
        Some(serde_json::json!({
            "tanggal": lama.tanggal.to_string(),
            "jumlah_butir": lama.jumlah_butir,
            "berat_total_kg": lama.berat_total_kg,
            "berat_rusak_kg": lama.berat_rusak_kg,
            "populasi_ayam": lama.populasi_ayam,
            "catatan": lama.catatan
        })),
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_butir": req.jumlah_butir,
            "berat_total_kg": req.berat_total_kg,
            "berat_rusak_kg": req.berat_rusak_kg,
            "populasi_ayam": req.populasi_ayam,
            "catatan": catatan
        })),
        alamat_ip,
    )
    .await?;

    tx.commit().await?;

    crate::repo::produksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data produksi gagal dimuat setelah diubah."))
}

/// Batalkan produksi dengan menulis baris buku besar pembalik.
pub async fn batalkan(pool: &PgPool, id: i64, oleh: i64, alamat_ip: Option<&str>) -> AppResult<()> {
    let lama = crate::repo::produksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Data produksi tidak ditemukan."))?;

    let berat = Decimal::try_from(lama.berat_layak_jual_kg).unwrap_or(Decimal::ZERO);

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    sqlx::query("DELETE FROM produksi WHERE id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;

    if !berat.is_zero() {
        crate::repo::insert_ledger(
            &mut tx,
            lama.tanggal,
            "keluar",
            Some("produksi"),
            Some(id),
            -berat,
            Some("Pembatalan data produksi"),
            oleh,
        )
        .await?;
    }

    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "delete",
        "produksi",
        Some(id),
        Some(serde_json::json!({
            "tanggal": lama.tanggal.to_string(),
            "jumlah_butir": lama.jumlah_butir,
            "berat_layak_jual_kg": lama.berat_layak_jual_kg
        })),
        None,
        alamat_ip,
    )
    .await?;

    tx.commit().await?;
    Ok(())
}

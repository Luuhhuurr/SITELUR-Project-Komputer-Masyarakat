//! Use case persediaan — BR-06, BR-08, BR-09, BR-13, BR-14.

use rust_decimal::Decimal;
use sqlx::PgPool;

use crate::domain;
use crate::dto::{Koreksi, RekonsiliasiRequest, SaldoAwalRequest};
use crate::error::{AppError, AppResult};
use crate::util::teks_bersih;

/// Tetapkan stok awal periode — BR-06.
pub async fn saldo_awal(
    pool: &PgPool,
    req: &SaldoAwalRequest,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Decimal> {
    let jumlah = domain::desimal_dari_f64(
        req.jumlah_kg,
        "jumlah_kg",
        "Jumlah stok harus berupa angka.",
    )?;
    if jumlah < Decimal::ZERO {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "jumlah_kg",
            "Jumlah stok tidak boleh negatif.",
        ));
    }
    let catatan = teks_bersih(req.catatan.clone());

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;
    let saldo = crate::repo::insert_ledger(
        &mut tx,
        req.tanggal,
        "saldo_awal",
        Some("saldo_awal"),
        None,
        jumlah,
        catatan.as_deref(),
        oleh,
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "create",
        "saldo_awal",
        None,
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_kg": req.jumlah_kg,
            "catatan": catatan
        })),
        alamat_ip,
    )
    .await?;
    tx.commit().await?;

    Ok(saldo)
}

/// Catat usulan koreksi dari hasil penimbangan fisik — BR-08, BR-13, BR-14.
///
/// Usulan ini **tidak** mengubah stok. Baru setelah disetujui pursues delta ke
/// buku besar.
pub async fn rekonsiliasi(
    pool: &PgPool,
    req: &RekonsiliasiRequest,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Koreksi> {
    let stok_fisik = domain::desimal_dari_f64(
        req.stok_fisik_kg,
        "stok_fisik_kg",
        "Stok fisik harus berupa angka.",
    )?;
    if stok_fisik < Decimal::ZERO {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "stok_fisik_kg",
            "Stok fisik tidak boleh negatif.",
        ));
    }
    domain::validasi_alasan(&req.alasan)?;

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;
    let saldo_sistem = crate::repo::saldo_stok(&mut *tx).await?;
    let id = crate::repo::insert_koreksi(
        &mut tx,
        req.tanggal,
        stok_fisik,
        saldo_sistem,
        req.alasan.trim(),
        oleh,
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "create",
        "koreksi",
        Some(id),
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "stok_fisik_kg": req.stok_fisik_kg,
            "saldo_sistem_kg": crate::repo::n(saldo_sistem),
            "alasan": req.alasan.trim()
        })),
        alamat_ip,
    )
    .await?;
    tx.commit().await?;

    crate::repo::koreksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data koreksi gagal dimuat setelah disimpan."))
}

/// Setujui usulan koreksi — BR-09, BR-14.
///
/// Delta yang ditulis di buku besar dihitung ulang terhadap saldo saat
/// persetujuan, bukan terhadap saldo saat usulan dibuat. Dengan begitu
/// koreksi tetap menyamakan saldo sistem dengan stok fisik meskipun ada
/// transaksi lain di antaranya.
pub async fn setujui(
    pool: &PgPool,
    id: i64,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Koreksi> {
    let koreksi = crate::repo::koreksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Usulan koreksi tidak ditemukan."))?;

    if koreksi.status != "usulan" {
        return Err(AppError::konflik(format!(
            "Usulan koreksi sudah berstatus `{}`.",
            koreksi.status
        )));
    }

    let mut tx = pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;

    let saldo_sekarang = crate::repo::saldo_stok(&mut *tx).await?;
    let stok_fisik = Decimal::try_from(koreksi.stok_fisik_kg).unwrap_or(Decimal::ZERO);
    let delta = domain::selisih_stok(stok_fisik, saldo_sekarang);

    crate::repo::insert_ledger(
        &mut tx,
        koreksi.tanggal,
        "koreksi",
        Some("koreksi"),
        Some(id),
        delta,
        Some(&koreksi.alasan),
        oleh,
    )
    .await?;

    crate::repo::setujui_koreksi(&mut tx, id, oleh).await?;

    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "approve",
        "koreksi",
        Some(id),
        Some(serde_json::json!({ "status": koreksi.status })),
        Some(serde_json::json!({ "status": "diterima", "delta_kg": crate::repo::n(delta) })),
        alamat_ip,
    )
    .await?;

    tx.commit().await?;

    crate::repo::koreksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data koreksi gagal dimuat setelah disetujui."))
}

/// Tolak usulan koreksi dengan alasan penolakan.
pub async fn tolak(
    pool: &PgPool,
    id: i64,
    alasan_penolakan: &str,
    oleh: i64,
    alamat_ip: Option<&str>,
) -> AppResult<Koreksi> {
    if alasan_penolakan.trim().chars().count() < 5 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "alasan_penolakan",
            "Alasan penolakan wajib diisi minimal 5 karakter.",
        ));
    }

    let koreksi = crate::repo::koreksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Usulan koreksi tidak ditemukan."))?;

    if koreksi.status != "usulan" {
        return Err(AppError::konflik(format!(
            "Usulan koreksi sudah berstatus `{}`.",
            koreksi.status
        )));
    }

    let mut tx = pool.begin().await?;
    crate::repo::tolak_koreksi(&mut tx, id, alasan_penolakan.trim()).await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(oleh),
        "reject",
        "koreksi",
        Some(id),
        Some(serde_json::json!({ "status": koreksi.status })),
        Some(serde_json::json!({
            "status": "ditolak",
            "alasan_penolakan": alasan_penolakan.trim()
        })),
        alamat_ip,
    )
    .await?;
    tx.commit().await?;

    crate::repo::koreksi_by_id(pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data koreksi gagal dimuat setelah ditolak."))
}

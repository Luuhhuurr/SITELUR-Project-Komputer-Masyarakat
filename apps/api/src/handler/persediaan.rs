use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::Json;
use rust_decimal::Decimal;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::domain;
use crate::dto::{RekonsiliasiRequest, RentangQuery, SaldoAwalRequest, TolakKoreksiRequest};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{dibuat, ok, teks_bersih, AlamatIp};

const PETUGAS: &[Peran] = &[Peran::Petugas, Peran::Pengurus, Peran::Admin];
const PENGURUS: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /persediaan/stok
pub async fn stok(State(state): State<AppState>, _pengguna: PenggunaAktif) -> AppResult<Response> {
    let data = crate::laporan::ringkasan_stok(&state.pool).await?;
    Ok(ok(data))
}

/// GET /persediaan/ledger
pub async fn ledger(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_ledger(&state.pool).await?;
    Ok(ok(data))
}

/// POST /persediaan/saldo-awal — menetapkan stok awal periode.
pub async fn saldo_awal(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<SaldoAwalRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;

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
    let catatan = teks_bersih(req.catatan);

    let mut tx = state.pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;
    let saldo = crate::repo::insert_ledger(
        &mut tx,
        req.tanggal,
        "saldo_awal",
        Some("saldo_awal"),
        None,
        jumlah,
        catatan.as_deref(),
        pengguna.id,
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "create",
        "saldo_awal",
        None,
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_kg": req.jumlah_kg,
            "catatan": catatan
        })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    Ok(dibuat(serde_json::json!({
        "tanggal": req.tanggal.to_string(),
        "jumlah_kg": req.jumlah_kg,
        "saldo_setelah": crate::repo::n(saldo)
    })))
}

/// POST /persediaan/rekonsiliasi — usulan koreksi stok (BR-08, BR-13, BR-14).
pub async fn rekonsiliasi(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<RekonsiliasiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;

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

    let mut tx = state.pool.begin().await?;
    crate::repo::kunci_stok(&mut *tx).await?;
    let saldo_sistem = crate::repo::saldo_stok(&mut *tx).await?;
    let id = crate::repo::insert_koreksi(
        &mut tx,
        req.tanggal,
        stok_fisik,
        saldo_sistem,
        req.alasan.trim(),
        pengguna.id,
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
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
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    let koreksi = crate::repo::koreksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data koreksi gagal dimuat setelah disimpan."))?;

    Ok(dibuat(koreksi))
}

/// GET /persediaan/koreksi
pub async fn list_koreksi(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_koreksi(&state.pool).await?;
    Ok(ok(data))
}

/// POST /persediaan/koreksi/{id}/setujui — BR-09, BR-14.
pub async fn setujui(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;

    let koreksi = crate::repo::koreksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Usulan koreksi tidak ditemukan."))?;

    if koreksi.status != "usulan" {
        return Err(AppError::konflik(format!(
            "Usulan koreksi sudah berstatus `{}`.",
            koreksi.status
        )));
    }

    let mut tx = state.pool.begin().await?;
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
        pengguna.id,
    )
    .await?;

    crate::repo::setujui_koreksi(&mut tx, id, pengguna.id).await?;

    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "approve",
        "koreksi",
        Some(id),
        Some(serde_json::json!({ "status": koreksi.status })),
        Some(serde_json::json!({ "status": "diterima", "delta_kg": crate::repo::n(delta) })),
        ip.0.as_deref(),
    )
    .await?;

    tx.commit().await?;

    let hasil = crate::repo::koreksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data koreksi gagal dimuat setelah disetujui."))?;
    Ok(ok(hasil))
}

/// POST /persediaan/koreksi/{id}/tolak
pub async fn tolak(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<TolakKoreksiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;

    if req.alasan_penolakan.trim().chars().count() < 5 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "alasan_penolakan",
            "Alasan penolakan wajib diisi minimal 5 karakter.",
        ));
    }

    let koreksi = crate::repo::koreksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Usulan koreksi tidak ditemukan."))?;

    if koreksi.status != "usulan" {
        return Err(AppError::konflik(format!(
            "Usulan koreksi sudah berstatus `{}`.",
            koreksi.status
        )));
    }

    let mut tx = state.pool.begin().await?;
    crate::repo::tolak_koreksi(&mut tx, id, req.alasan_penolakan.trim()).await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "reject",
        "koreksi",
        Some(id),
        Some(serde_json::json!({ "status": koreksi.status })),
        Some(serde_json::json!({
            "status": "ditolak",
            "alasan_penolakan": req.alasan_penolakan.trim()
        })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    let hasil = crate::repo::koreksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Data koreksi gagal dimuat setelah ditolak."))?;
    Ok(ok(hasil))
}

/// GET /persediaan/ringkasan
pub async fn ringkasan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let hari_ini = chrono::Utc::now().date_naive();
    let dari = query
        .dari
        .unwrap_or_else(|| hari_ini - chrono::Duration::days(29));
    let sampai = query.sampai.unwrap_or(hari_ini);
    let data = crate::laporan::ringkasan_persediaan(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

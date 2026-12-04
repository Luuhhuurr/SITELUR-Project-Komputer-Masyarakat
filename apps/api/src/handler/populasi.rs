use axum::extract::State;
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Peran, Pengguna as PenggunaAktif};
use crate::dto::CatatPopulasiRequest;
use crate::domain;
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{dibuat, ok, teks_bersih, AlamatIp};

/// GET /populasi
pub async fn list(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_populasi(&state.pool).await?;
    Ok(ok(data))
}

/// POST /populasi
pub async fn buat(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<CatatPopulasiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(
        &pengguna,
        &[Peran::Petugas, Peran::Pengurus, Peran::Admin],
    )?;
    domain::validasi_populasi(req.jumlah_ayam)?;

    let catatan = teks_bersih(req.catatan);
    let mut tx = state.pool.begin().await?;
    let id = crate::repo::insert_populasi(
        &mut tx,
        req.tanggal,
        req.jumlah_ayam,
        catatan.as_deref(),
        pengguna.id,
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "create",
        "populasi",
        Some(id),
        None,
        Some(serde_json::json!({
            "tanggal": req.tanggal.to_string(),
            "jumlah_ayam": req.jumlah_ayam,
            "catatan": catatan
        })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    let daftar = crate::repo::daftar_populasi(&state.pool).await?;
    let populasi = daftar
        .into_iter()
        .find(|p| p.id == id)
        .ok_or_else(|| AppError::internal("Data populasi gagal dimuat setelah disimpan."))?;

    Ok(dibuat(populasi))
}

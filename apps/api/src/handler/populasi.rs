use crate::openapi::AmplopData;
use axum::extract::State;
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::domain;
use crate::dto::{CatatPopulasiRequest, Populasi};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{dibuat, ok, AlamatIp};

/// GET /populasi
#[utoipa::path(
    get,
    path = "/api/v1/populasi",
    tag = "Populasi",
    description = "Daftar catatan populasi ayam.",
    responses(
        (status = 200, description = "Daftar populasi", body = AmplopData<Vec<Populasi>>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn list(State(state): State<AppState>, _pengguna: PenggunaAktif) -> AppResult<Response> {
    let data = crate::repo::daftar_populasi(&state.pool).await?;
    Ok(ok(data))
}

/// POST /populasi
#[utoipa::path(
    post,
    path = "/api/v1/populasi",
    tag = "Populasi",
    description = "Catat populasi ayam pada tanggal tertentu.",
    responses(
        (status = 201, description = "Populasi tercatat", body = AmplopData<Populasi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn buat(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<CatatPopulasiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, &[Peran::Petugas, Peran::Pengurus, Peran::Admin])?;
    domain::validasi_populasi(req.jumlah_ayam)?;

    let catatan = crate::util::teks_bersih(req.catatan);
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

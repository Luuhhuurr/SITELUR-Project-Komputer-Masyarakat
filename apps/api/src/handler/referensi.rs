use crate::dto::AlasanKoreksi;
use crate::openapi::AmplopData;
use axum::extract::State;
use axum::response::Response;

use crate::auth::Pengguna as PenggunaAktif;
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

/// GET /referensi/alasan-koreksi
#[utoipa::path(
    get,
    path = "/api/v1/referensi/alasan-koreksi",
    tag = "Referensi",
    description = "Daftar alasan koreksi stok yang dapat dipilih.",
    responses(
        (status = 200, description = "Daftar alasan koreksi", body = AmplopData<Vec<AlasanKoreksi>>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn alasan_koreksi(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_alasan_koreksi(&state.pool).await?;
    Ok(ok(data))
}

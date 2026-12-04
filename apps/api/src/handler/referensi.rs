use axum::extract::State;
use axum::response::Response;

use crate::auth::Pengguna as PenggunaAktif;
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

/// GET /referensi/alasan-koreksi
pub async fn alasan_koreksi(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_alasan_koreksi(&state.pool).await?;
    Ok(ok(data))
}

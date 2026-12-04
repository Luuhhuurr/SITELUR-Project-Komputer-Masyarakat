use axum::extract::{Query, State};
use axum::response::Response;

use crate::auth::Pengguna as PenggunaAktif;
use crate::dto::GrafikQuery;
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

/// GET /dashboard/ringkasan
pub async fn ringkasan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::laporan::ringkasan_dashboard(&state.pool).await?;
    Ok(ok(data))
}

/// GET /dashboard/produksi-grafik
pub async fn grafik_produksi(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<GrafikQuery>,
) -> AppResult<Response> {
    let rentang = query.rentang.unwrap_or(30).clamp(1, 365);
    let sejak = chrono::Utc::now().date_naive() - chrono::Duration::days(rentang - 1);
    let data = crate::laporan::grafik_produksi(&state.pool, sejak).await?;
    Ok(ok(data))
}

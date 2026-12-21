use crate::openapi::AmplopData;
use axum::extract::{Query, State};
use axum::response::Response;

use crate::auth::Pengguna as PenggunaAktif;
use crate::dto::{GrafikQuery, RingkasanDashboard, TitikProduksiGrafik};
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

/// GET /dashboard/ringkasan
#[utoipa::path(
    get,
    path = "/api/v1/dashboard/ringkasan",
    tag = "Dashboard",
    description = "Ringkasan operasional untuk halaman dashboard.",
    responses(
        (status = 200, description = "Ringkasan dashboard", body = AmplopData<RingkasanDashboard>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn ringkasan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::laporan::ringkasan_dashboard(&state.pool).await?;
    Ok(ok(data))
}

/// GET /dashboard/produksi-grafik
#[utoipa::path(
    get,
    path = "/api/v1/dashboard/produksi-grafik",
    tag = "Dashboard",
    description = "Titik data produksi harian untuk grafik dashboard.",
    params(GrafikQuery),
    responses(
        (status = 200, description = "Titik grafik produksi", body = AmplopData<Vec<TitikProduksiGrafik>>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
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

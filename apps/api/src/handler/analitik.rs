use crate::openapi::AmplopData;
use axum::extract::{Query, State};
use axum::response::Response;

use crate::auth::Pengguna as PenggunaAktif;
use crate::dto::{InsightAnalitik, RentangQuery};
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

/// GET /analitik/insight — insight operasional untuk rentang tanggal tertentu.
#[utoipa::path(
    get,
    path = "/api/v1/analitik/insight",
    tag = "Analitik",
    description = "Insight operasional: tren produksi, proyeksi stok, anomali, dan skor kesehatan.",
    params(RentangQuery),
    responses(
        (status = 200, description = "Insight analitik", body = AmplopData<InsightAnalitik>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn insight(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let hari_ini = chrono::Utc::now().date_naive();
    let sampai = query.sampai.unwrap_or(hari_ini);
    let dari = query
        .dari
        .unwrap_or_else(|| sampai - chrono::Duration::days(29));
    let data = crate::analitik::insight(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

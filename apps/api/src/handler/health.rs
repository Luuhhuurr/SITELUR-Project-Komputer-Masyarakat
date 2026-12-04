use axum::extract::State;
use axum::response::Response;

use crate::dto::HealthStatus;
use crate::error::AppResult;
use crate::state::AppState;

use super::ok;

/// GET /health — pemeriksaan kesehatan layanan dan koneksi database.
pub async fn health(State(state): State<AppState>) -> AppResult<Response> {
    let database = match sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&state.pool)
        .await
    {
        Ok(_) => "ok",
        Err(_) => "error",
    };

    let status = if database == "ok" { "ok" } else { "degraded" };
    Ok(ok(HealthStatus {
        status,
        versi: env!("CARGO_PKG_VERSION"),
        database,
    }))
}

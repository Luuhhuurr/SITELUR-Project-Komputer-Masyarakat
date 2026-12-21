use crate::openapi::AmplopData;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

use crate::dto::{HealthStatus, StatusSiap};
use crate::error::AppResult;
use crate::state::AppState;

/// GET /health — pemeriksaan kesehatan layanan dan koneksi database.
///
/// Mengembalikan 503 bila database tidak dapat dihubungi, sehingga load
/// balancer dan monitoring tahu layanan belum siap menerima trafik.
#[utoipa::path(
    get,
    path = "/health",
    tag = "Sistem",
    description = "Pemeriksaan kesehatan layanan dan koneksi database.",
    responses(
        (status = 200, description = "Layanan sehat", body = AmplopData<HealthStatus>),
        (status = 503, description = "Database tidak dapat dihubungi", body = AmplopData<HealthStatus>),
    )
)]
pub async fn health(State(state): State<AppState>) -> AppResult<Response> {
    let database = match sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&state.pool)
        .await
    {
        Ok(_) => "ok",
        Err(err) => {
            tracing::error!("Pemeriksaan kesehatan gagal: {err}");
            "error"
        }
    };

    let (status, kode) = if database == "ok" {
        (StatusCode::OK, "ok")
    } else {
        (StatusCode::SERVICE_UNAVAILABLE, "degraded")
    };

    let body = HealthStatus {
        status: kode.to_string(),
        versi: env!("CARGO_PKG_VERSION").to_string(),
        database: database.to_string(),
    };

    Ok((status, Json(json!({ "data": body }))).into_response())
}

/// GET /ready — kesiapan menerima trafik (siap bila database hidup).
#[utoipa::path(
    get,
    path = "/ready",
    tag = "Sistem",
    description = "Kesiapan menerima trafik.",
    responses(
        (status = 200, description = "Layanan siap", body = AmplopData<StatusSiap>),
        (status = 503, description = "Layanan belum siap", body = AmplopData<StatusSiap>),
    )
)]
pub async fn siap(State(state): State<AppState>) -> AppResult<Response> {
    let database = sqlx::query_scalar::<_, i32>("SELECT 1")
        .fetch_one(&state.pool)
        .await;

    match database {
        Ok(_) => Ok((StatusCode::OK, Json(json!({ "data": { "siap": true } }))).into_response()),
        Err(err) => {
            tracing::warn!("Layanan belum siap: {err}");
            Ok((
                StatusCode::SERVICE_UNAVAILABLE,
                Json(json!({ "data": { "siap": false } })),
            )
                .into_response())
        }
    }
}

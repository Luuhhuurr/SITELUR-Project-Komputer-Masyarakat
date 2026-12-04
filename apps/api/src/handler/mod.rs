//! Lapisan HTTP (Axum handlers).

pub mod audit;
pub mod auth;
pub mod dashboard;
pub mod health;
pub mod laporan;
pub mod pengguna;
pub mod penjualan;
pub mod persediaan;
pub mod populasi;
pub mod produksi;
pub mod referensi;

use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Serialize;
use serde_json::json;

use crate::error::AppError;
use crate::state::AppState;

/// Bungkus data tunggal dalam amplop `{ "data": ... }`.
pub(crate) fn ok<T: Serialize>(data: T) -> Response {
    (StatusCode::OK, Json(json!({ "data": data }))).into_response()
}

/// Bungkus data tunggal dengan status 201.
pub(crate) fn dibuat<T: Serialize>(data: T) -> Response {
    (StatusCode::CREATED, Json(json!({ "data": data }))).into_response()
}

/// Bungkus daftar beserta metadata paginasi.
pub(crate) fn daftar<T: Serialize>(
    data: Vec<T>,
    total: i64,
    halaman: i64,
    per_halaman: i64,
) -> Response {
    (
        StatusCode::OK,
        Json(json!({
            "data": data,
            "meta": { "total": total, "halaman": halaman, "per_halaman": per_halaman }
        })),
    )
        .into_response()
}

/// Ambil alamat IP klien dari header proxy (bila ada).
pub(crate) fn alamat_ip(headers: &HeaderMap) -> Option<String> {
    headers
        .get("x-forwarded-for")
        .and_then(|v| v.to_str().ok())
        .map(|v| v.split(',').next().unwrap_or(v).trim().to_string())
        .or_else(|| {
            headers
                .get("x-real-ip")
                .and_then(|v| v.to_str().ok())
                .map(|v| v.trim().to_string())
        })
        .filter(|v| !v.is_empty())
}

/// Ringkas teks bebas (maks 500 karakter) dan kembalikan `None` bila kosong.
pub(crate) fn teks_bersih(nilai: Option<String>) -> Option<String> {
    nilai
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .map(|v| v.chars().take(500).collect())
}

/// Versi ringkas untuk nilai `&str`.
pub(crate) fn bersih(nilai: &str) -> Option<String> {
    teks_bersih(Some(nilai.to_string()))
}

/// Extractor alamat IP klien (dari header proxy) untuk jejak audit.
pub struct AlamatIp(pub Option<String>);

impl FromRequestParts<AppState> for AlamatIp {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        _state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        Ok(AlamatIp(alamat_ip(&parts.headers)))
    }
}

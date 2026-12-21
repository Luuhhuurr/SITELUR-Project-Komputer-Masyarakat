use crate::openapi::AmplopDaftar;
use axum::extract::{Query, State};
use axum::response::Response;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::dto::{AuditLog, AuditQuery};
use crate::error::AppResult;
use crate::state::AppState;

use super::daftar;

const PENGURUS: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /audit
#[utoipa::path(
    get,
    path = "/api/v1/audit",
    tag = "Audit",
    description = "Jejak audit perubahan data oleh pengguna.",
    params(AuditQuery),
    responses(
        (status = 200, description = "Daftar jejak audit", body = AmplopDaftar<AuditLog>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
    )
)]
pub async fn list(
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Query(query): Query<AuditQuery>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    let (halaman, per_halaman) = crate::dto::HalamanQuery {
        halaman: query.halaman,
        per_halaman: query.per_halaman,
    }
    .ambil();
    let (data, total) = crate::repo::daftar_audit(
        &state.pool,
        halaman,
        per_halaman,
        query.entitas.as_deref(),
        query.entitas_id,
    )
    .await?;
    Ok(daftar(data, total, halaman, per_halaman))
}

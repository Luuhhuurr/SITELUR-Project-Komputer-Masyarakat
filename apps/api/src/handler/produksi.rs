use crate::openapi::{AmplopDaftar, AmplopData};
use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::dto::{CatatProduksiRequest, Pesan, Produksi, ProduksiQuery};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{daftar, dibuat, ok, AlamatIp};

const PETUGAS: &[Peran] = &[Peran::Petugas, Peran::Pengurus, Peran::Admin];
const PENGURUS: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /produksi
#[utoipa::path(
    get,
    path = "/api/v1/produksi",
    tag = "Produksi",
    description = "Daftar produksi telur dengan paginasi dan rentang tanggal.",
    params(ProduksiQuery),
    responses(
        (status = 200, description = "Daftar produksi", body = AmplopDaftar<Produksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn list(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<ProduksiQuery>,
) -> AppResult<Response> {
    let (halaman, per_halaman) = crate::dto::HalamanQuery {
        halaman: query.halaman,
        per_halaman: query.per_halaman,
    }
    .ambil();
    let (data, total) =
        crate::repo::daftar_produksi(&state.pool, halaman, per_halaman, query.dari, query.sampai)
            .await?;
    Ok(daftar(data, total, halaman, per_halaman))
}

/// GET /produksi/{id}
#[utoipa::path(
    get,
    path = "/api/v1/produksi/{id}",
    tag = "Produksi",
    description = "Ambil satu catatan produksi.",
    responses(
        (status = 200, description = "Detail produksi", body = AmplopData<Produksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 404, description = "Data produksi tidak ditemukan"),
    )
)]
pub async fn detail(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let produksi = crate::repo::produksi_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Data produksi tidak ditemukan."))?;
    Ok(ok(produksi))
}

/// POST /produksi — BR-02, BR-03, BR-04, BR-07.
#[utoipa::path(
    post,
    path = "/api/v1/produksi",
    tag = "Produksi",
    description = "Catat produksi telur; menambah saldo stok melalui buku besar.",
    responses(
        (status = 201, description = "Produksi tercatat", body = AmplopData<Produksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn buat(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<CatatProduksiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;
    let produksi =
        crate::service::produksi::catat(&state.pool, &req, pengguna.id, ip.0.as_deref()).await?;
    Ok(dibuat(produksi))
}

/// PUT /produksi/{id} — koreksi data produksi oleh pengurus (menyesuaikan ledger).
#[utoipa::path(
    put,
    path = "/api/v1/produksi/{id}",
    tag = "Produksi",
    description = "Koreksi data produksi; buku besar disesuaikan.",
    responses(
        (status = 200, description = "Produksi dikoreksi", body = AmplopData<Produksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Data produksi tidak ditemukan"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn ubah(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<CatatProduksiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    let produksi =
        crate::service::produksi::koreksi(&state.pool, id, &req, pengguna.id, ip.0.as_deref())
            .await?;
    Ok(ok(produksi))
}

/// DELETE /produksi/{id} — pembatalan produksi oleh pengurus (ledger pembalik).
#[utoipa::path(
    delete,
    path = "/api/v1/produksi/{id}",
    tag = "Produksi",
    description = "Batalkan produksi; entri pembalik ditambahkan ke buku besar.",
    responses(
        (status = 200, description = "Produksi dibatalkan", body = AmplopData<Pesan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Data produksi tidak ditemukan"),
    )
)]
pub async fn hapus(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    crate::service::produksi::batalkan(&state.pool, id, pengguna.id, ip.0.as_deref()).await?;
    Ok(ok(
        serde_json::json!({ "pesan": "Data produksi berhasil dibatalkan." }),
    ))
}

use crate::openapi::{AmplopDaftar, AmplopData};
use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::dto::{
    BuatPesananRequest, LaporanOmzet, Penjualan, PenjualanQuery, Pesanan, PesananQuery,
    RealisasiRequest, UbahPesananRequest,
};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{daftar, dibuat, ok, AlamatIp};

const PETUGAS: &[Peran] = &[Peran::Petugas, Peran::Pengurus, Peran::Admin];
const PENGURUS: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /pesanan
#[utoipa::path(
    get,
    path = "/api/v1/pesanan",
    tag = "Pesanan",
    description = "Daftar pesanan pelanggan dengan paginasi dan filter status.",
    params(PesananQuery),
    responses(
        (status = 200, description = "Daftar pesanan", body = AmplopDaftar<Pesanan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn list_pesanan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<PesananQuery>,
) -> AppResult<Response> {
    let (halaman, per_halaman) = crate::dto::HalamanQuery {
        halaman: query.halaman,
        per_halaman: query.per_halaman,
    }
    .ambil();
    let (data, total) = crate::repo::daftar_pesanan(
        &state.pool,
        halaman,
        per_halaman,
        query.status.as_deref(),
        query.dari,
        query.sampai,
    )
    .await?;
    Ok(daftar(data, total, halaman, per_halaman))
}

/// GET /pesanan/{id}
#[utoipa::path(
    get,
    path = "/api/v1/pesanan/{id}",
    tag = "Pesanan",
    description = "Ambil detail pesanan beserta riwayat realisasinya.",
    responses(
        (status = 200, description = "Detail pesanan", body = AmplopData<Pesanan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 404, description = "Pesanan tidak ditemukan"),
    )
)]
pub async fn detail_pesanan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    let pesanan = crate::repo::pesanan_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Pesanan tidak ditemukan."))?;
    Ok(ok(pesanan))
}

/// POST /pesanan — BR-11: pembuatan pesanan tidak mengubah stok.
#[utoipa::path(
    post,
    path = "/api/v1/pesanan",
    tag = "Pesanan",
    description = "Buat pesanan; belum mengubah stok.",
    responses(
        (status = 201, description = "Pesanan dibuat", body = AmplopData<Pesanan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn buat_pesanan(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<BuatPesananRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;
    let pesanan =
        crate::service::penjualan::buat_pesanan(&state.pool, &req, pengguna.id, ip.0.as_deref())
            .await?;
    Ok(dibuat(pesanan))
}

/// PATCH /pesanan/{id} — hanya pesanan berstatus draft atau menunggu.
#[utoipa::path(
    patch,
    path = "/api/v1/pesanan/{id}",
    tag = "Pesanan",
    description = "Ubah pesanan yang masih berstatus draft atau menunggu.",
    responses(
        (status = 200, description = "Pesanan diperbarui", body = AmplopData<Pesanan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Pesanan tidak ditemukan"),
        (status = 422, description = "Pesanan tidak dapat diubah pada status ini"),
    )
)]
pub async fn ubah_pesanan(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<UbahPesananRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;
    let pesanan = crate::service::penjualan::ubah_pesanan(
        &state.pool,
        id,
        &req,
        pengguna.id,
        ip.0.as_deref(),
    )
    .await?;
    Ok(ok(pesanan))
}

/// POST /pesanan/{id}/batal
#[utoipa::path(
    post,
    path = "/api/v1/pesanan/{id}/batal",
    tag = "Pesanan",
    description = "Batalkan pesanan.",
    responses(
        (status = 200, description = "Pesanan dibatalkan", body = AmplopData<Pesanan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Pesanan tidak ditemukan"),
    )
)]
pub async fn batal_pesanan(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    let pesanan =
        crate::service::penjualan::batal_pesanan(&state.pool, id, pengguna.id, ip.0.as_deref())
            .await?;
    Ok(ok(pesanan))
}

/// POST /pesanan/{id}/realisasi — BR-05, BR-12.
#[utoipa::path(
    post,
    path = "/api/v1/pesanan/{id}/realisasi",
    tag = "Pesanan",
    description = "Catat penyerahan telur; mengurangi stok dan menambah omzet.",
    responses(
        (status = 201, description = "Realisasi tercatat", body = AmplopData<Penjualan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Pesanan tidak ditemukan"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn realisasi(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<RealisasiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;
    let penjualan =
        crate::service::penjualan::realisasi(&state.pool, id, &req, pengguna.id, ip.0.as_deref())
            .await?;
    Ok(dibuat(penjualan))
}

/// GET /penjualan
#[utoipa::path(
    get,
    path = "/api/v1/penjualan",
    tag = "Penjualan",
    description = "Daftar transaksi penjualan telur.",
    params(PenjualanQuery),
    responses(
        (status = 200, description = "Daftar penjualan", body = AmplopDaftar<Penjualan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn list_penjualan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<PenjualanQuery>,
) -> AppResult<Response> {
    let (halaman, per_halaman) = crate::dto::HalamanQuery {
        halaman: query.halaman,
        per_halaman: query.per_halaman,
    }
    .ambil();
    let (data, total) =
        crate::repo::daftar_penjualan(&state.pool, halaman, per_halaman, query.dari, query.sampai)
            .await?;
    Ok(daftar(data, total, halaman, per_halaman))
}

/// GET /penjualan/omzet
#[utoipa::path(
    get,
    path = "/api/v1/penjualan/omzet",
    tag = "Penjualan",
    description = "Rekap omzet harian dalam rentang tanggal.",
    params(PenjualanQuery),
    responses(
        (status = 200, description = "Rekap omzet", body = AmplopData<LaporanOmzet>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn omzet(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<PenjualanQuery>,
) -> AppResult<Response> {
    let hari_ini = chrono::Utc::now().date_naive();
    let dari = query
        .dari
        .unwrap_or_else(|| hari_ini - chrono::Duration::days(29));
    let sampai = query.sampai.unwrap_or(hari_ini);
    let data = crate::laporan::laporan_omzet(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

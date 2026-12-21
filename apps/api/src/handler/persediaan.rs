use crate::openapi::AmplopData;
use axum::extract::{Path, Query, State};
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Pengguna as PenggunaAktif, Peran};
use crate::dto::{
    EntriLedger, HasilSaldoAwal, Koreksi, RekonsiliasiRequest, RentangQuery, RingkasanPersediaan,
    RingkasanStok, SaldoAwalRequest, TolakKoreksiRequest,
};
use crate::error::AppResult;
use crate::state::AppState;

use super::{dibuat, ok, AlamatIp};

const PETUGAS: &[Peran] = &[Peran::Petugas, Peran::Pengurus, Peran::Admin];
const PENGURUS: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /persediaan/stok
#[utoipa::path(
    get,
    path = "/api/v1/persediaan/stok",
    tag = "Persediaan",
    description = "Ringkasan saldo stok terkini.",
    responses(
        (status = 200, description = "Ringkasan stok", body = AmplopData<RingkasanStok>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn stok(State(state): State<AppState>, _pengguna: PenggunaAktif) -> AppResult<Response> {
    let data = crate::laporan::ringkasan_stok(&state.pool).await?;
    Ok(ok(data))
}

/// GET /persediaan/ledger
#[utoipa::path(
    get,
    path = "/api/v1/persediaan/ledger",
    tag = "Persediaan",
    description = "Seluruh entri buku besar stok (append-only).",
    responses(
        (status = 200, description = "Daftar entri buku besar", body = AmplopData<Vec<EntriLedger>>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn ledger(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_ledger(&state.pool).await?;
    Ok(ok(data))
}

/// POST /persediaan/saldo-awal — menetapkan stok awal periode.
#[utoipa::path(
    post,
    path = "/api/v1/persediaan/saldo-awal",
    tag = "Persediaan",
    description = "Tetapkan stok awal periode berjalan.",
    responses(
        (status = 201, description = "Saldo awal ditetapkan", body = AmplopData<HasilSaldoAwal>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 409, description = "Saldo awal untuk tanggal tersebut sudah ada"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn saldo_awal(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<SaldoAwalRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    let saldo =
        crate::service::persediaan::saldo_awal(&state.pool, &req, pengguna.id, ip.0.as_deref())
            .await?;
    Ok(dibuat(serde_json::json!({
        "tanggal": req.tanggal.to_string(),
        "jumlah_kg": req.jumlah_kg,
        "saldo_setelah": crate::repo::n(saldo)
    })))
}

/// POST /persediaan/rekonsiliasi — usulan koreksi stok (BR-08, BR-13, BR-14).
#[utoipa::path(
    post,
    path = "/api/v1/persediaan/rekonsiliasi",
    tag = "Persediaan",
    description = "Usulkan koreksi stok hasil hitungan fisik.",
    responses(
        (status = 201, description = "Usulan koreksi dibuat", body = AmplopData<Koreksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 422, description = "Data permintaan tidak valid"),
    )
)]
pub async fn rekonsiliasi(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<RekonsiliasiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PETUGAS)?;
    let koreksi =
        crate::service::persediaan::rekonsiliasi(&state.pool, &req, pengguna.id, ip.0.as_deref())
            .await?;
    Ok(dibuat(koreksi))
}

/// GET /persediaan/koreksi
#[utoipa::path(
    get,
    path = "/api/v1/persediaan/koreksi",
    tag = "Persediaan",
    description = "Daftar usulan koreksi stok beserta status persetujuannya.",
    responses(
        (status = 200, description = "Daftar koreksi", body = AmplopData<Vec<Koreksi>>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn list_koreksi(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
) -> AppResult<Response> {
    let data = crate::repo::daftar_koreksi(&state.pool).await?;
    Ok(ok(data))
}

/// POST /persediaan/koreksi/{id}/setujui — BR-09, BR-14.
#[utoipa::path(
    post,
    path = "/api/v1/persediaan/koreksi/{id}/setujui",
    tag = "Persediaan",
    description = "Setujui usulan koreksi; saldo stok disesuaikan.",
    responses(
        (status = 200, description = "Koreksi disetujui", body = AmplopData<Koreksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Usulan koreksi tidak ditemukan"),
    )
)]
pub async fn setujui(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    let koreksi =
        crate::service::persediaan::setujui(&state.pool, id, pengguna.id, ip.0.as_deref()).await?;
    Ok(ok(koreksi))
}

/// POST /persediaan/koreksi/{id}/tolak
#[utoipa::path(
    post,
    path = "/api/v1/persediaan/koreksi/{id}/tolak",
    tag = "Persediaan",
    description = "Tolak usulan koreksi dengan alasan.",
    responses(
        (status = 200, description = "Koreksi ditolak", body = AmplopData<Koreksi>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
        (status = 403, description = "Peran pengguna tidak berwenang"),
        (status = 404, description = "Usulan koreksi tidak ditemukan"),
        (status = 422, description = "Alasan penolakan wajib diisi"),
    )
)]
pub async fn tolak(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<TolakKoreksiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, PENGURUS)?;
    let koreksi = crate::service::persediaan::tolak(
        &state.pool,
        id,
        &req.alasan_penolakan,
        pengguna.id,
        ip.0.as_deref(),
    )
    .await?;
    Ok(ok(koreksi))
}

/// GET /persediaan/ringkasan
#[utoipa::path(
    get,
    path = "/api/v1/persediaan/ringkasan",
    tag = "Persediaan",
    description = "Rekap mutasi stok per bulan dalam rentang tanggal.",
    params(RentangQuery),
    responses(
        (status = 200, description = "Rekap persediaan", body = AmplopData<RingkasanPersediaan>),
        (status = 401, description = "Token tidak valid atau kedaluwarsa"),
    )
)]
pub async fn ringkasan(
    State(state): State<AppState>,
    _pengguna: PenggunaAktif,
    Query(query): Query<RentangQuery>,
) -> AppResult<Response> {
    let hari_ini = chrono::Utc::now().date_naive();
    let dari = query
        .dari
        .unwrap_or_else(|| hari_ini - chrono::Duration::days(29));
    let sampai = query.sampai.unwrap_or(hari_ini);
    let data = crate::laporan::ringkasan_persediaan(&state.pool, dari, sampai).await?;
    Ok(ok(data))
}

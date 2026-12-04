use axum::extract::{Path, State};
use axum::response::Response;
use axum::Json;

use crate::auth::{self, Peran, Pengguna as PenggunaAktif};
use crate::dto::{BuatPenggunaRequest, Pengguna, ResetSandiRequest, UbahPenggunaRequest};
use crate::error::{AppError, AppResult};
use crate::state::AppState;

use super::{daftar, dibuat, ok, teks_bersih, AlamatIp};

const YANG_BISA: &[Peran] = &[Peran::Pengurus, Peran::Admin];

/// GET /pengguna
pub async fn list(
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    axum::extract::Query(query): axum::extract::Query<crate::dto::HalamanQuery>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, YANG_BISA)?;
    let (halaman, per_halaman) = query.ambil();
    let (data, total) = crate::repo::daftar_user(&state.pool, halaman, per_halaman).await?;
    Ok(daftar(data, total, halaman, per_halaman))
}

/// POST /pengguna
pub async fn buat(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Json(req): Json<BuatPenggunaRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, YANG_BISA)?;

    let username = req.username.trim().to_lowercase();
    if username.chars().count() < 3 || username.chars().count() > 50 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "username",
            "Username harus 3 sampai 50 karakter.",
        ));
    }
    if !username
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
    {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "username",
            "Username hanya boleh berisi huruf, angka, titik, garis, dan garis bawah.",
        ));
    }

    let nama = teks_bersih(Some(req.nama_pengguna.clone())).ok_or_else(|| {
        AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "nama_pengguna",
            "Nama pengguna wajib diisi.",
        )
    })?;
    if nama.chars().count() > 100 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "nama_pengguna",
            "Nama pengguna maksimal 100 karakter.",
        ));
    }

    if req.kata_sandi.chars().count() < 6 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "kata_sandi",
            "Kata sandi minimal 6 karakter.",
        ));
    }

    let peran = Peran::dari_str(&req.peran.trim()).ok_or_else(|| {
        AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "peran",
            "Peran harus salah satu dari: petugas, pengurus, admin.",
        )
    })?;

    if crate::repo::user_by_username(&state.pool, &username)
        .await?
        .is_some()
    {
        return Err(AppError::konflik(format!(
            "Username `{username}` sudah digunakan."
        )));
    }

    let hash = auth::hash_kata_sandi(&req.kata_sandi, &state.config)?;
    let mut tx = state.pool.begin().await?;
    let id = crate::repo::insert_user(&mut tx, &username, &nama, &hash, peran.as_str()).await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "create",
        "pengguna",
        Some(id),
        None,
        Some(serde_json::json!({ "username": username, "nama_pengguna": nama, "peran": peran.as_str() })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    let user = crate::repo::user_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Pengguna gagal dimuat setelah dibuat."))?;

    Ok(dibuat(Pengguna {
        id: user.id,
        username: user.username,
        nama_pengguna: user.nama_pengguna,
        peran: user.peran,
        aktif: user.aktif,
        dibuat_pada: user.dibuat_pada,
    }))
}

/// PATCH /pengguna/{id}
pub async fn ubah(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<UbahPenggunaRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, YANG_BISA)?;

    let target = crate::repo::user_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::tidak_ditemukan("Pengguna tidak ditemukan."))?;

    let nama = match req.nama_pengguna.as_deref() {
        Some(n) => {
            let n = teks_bersih(Some(n.to_string())).ok_or_else(|| {
                AppError::validasi_field(
                    "Data yang dikirim tidak valid.",
                    "nama_pengguna",
                    "Nama pengguna wajib diisi.",
                )
            })?;
            if n.chars().count() > 100 {
                return Err(AppError::validasi_field(
                    "Data yang dikirim tidak valid.",
                    "nama_pengguna",
                    "Nama pengguna maksimal 100 karakter.",
                ));
            }
            Some(n)
        }
        None => None,
    };

    let peran = match req.peran.as_deref() {
        Some(p) => Some(
            Peran::dari_str(p.trim())
                .ok_or_else(|| {
                    AppError::validasi_field(
                        "Data yang dikirim tidak valid.",
                        "peran",
                        "Peran harus salah satu dari: petugas, pengurus, admin.",
                    )
                })?
                .as_str(),
        ),
        None => None,
    };

    if req.aktif == Some(false) && target.id == pengguna.id {
        return Err(AppError::konflik(
            "Anda tidak dapat menonaktifkan akun sendiri.",
        ));
    }

    let mut tx = state.pool.begin().await?;
    crate::repo::update_user(
        &mut tx,
        id,
        nama.as_deref(),
        peran,
        req.aktif,
    )
    .await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "update",
        "pengguna",
        Some(id),
        Some(serde_json::json!({ "nama_pengguna": target.nama_pengguna, "peran": target.peran, "aktif": target.aktif })),
        Some(serde_json::json!({ "nama_pengguna": nama, "peran": peran, "aktif": req.aktif })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    let user = crate::repo::user_by_id(&state.pool, id)
        .await?
        .ok_or_else(|| AppError::internal("Pengguna gagal dimuat setelah diubah."))?;

    Ok(ok(Pengguna {
        id: user.id,
        username: user.username,
        nama_pengguna: user.nama_pengguna,
        peran: user.peran,
        aktif: user.aktif,
        dibuat_pada: user.dibuat_pada,
    }))
}

/// POST /pengguna/{id}/reset-password
pub async fn reset_sandi(
    ip: AlamatIp,
    State(state): State<AppState>,
    pengguna: PenggunaAktif,
    Path(id): Path<i64>,
    Json(req): Json<ResetSandiRequest>,
) -> AppResult<Response> {
    auth::butuh_peran(&pengguna, YANG_BISA)?;

    if req.kata_sandi.chars().count() < 6 {
        return Err(AppError::validasi_field(
            "Data yang dikirim tidak valid.",
            "kata_sandi",
            "Kata sandi minimal 6 karakter.",
        ));
    }

    if crate::repo::user_by_id(&state.pool, id).await?.is_none() {
        return Err(AppError::tidak_ditemukan("Pengguna tidak ditemukan."));
    }

    let hash = auth::hash_kata_sandi(&req.kata_sandi, &state.config)?;
    let mut tx = state.pool.begin().await?;
    crate::repo::update_password(&mut tx, id, &hash).await?;
    crate::repo::insert_audit(
        &mut tx,
        Some(pengguna.id),
        "reset_password",
        "pengguna",
        Some(id),
        None,
        Some(serde_json::json!({ "kata_sandi": "[disembunyikan]" })),
        ip.0.as_deref(),
    )
    .await?;
    tx.commit().await?;

    Ok(ok(serde_json::json!({ "pesan": "Kata sandi berhasil diatur ulang." })))
}
